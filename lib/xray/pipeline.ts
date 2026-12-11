import { randomUUID } from "node:crypto"
import { z } from "zod"
import { BudgetExceeded } from "./budget"
import type { XrayConfig } from "./config"
import { createRedactor, makeLogger } from "./log"
import { type Llm } from "./openrouter"
import { devProxyEnabled, resolvePublicAddress, safeFetch } from "./safe-fetch"
import { BusinessProfileSchema, CompetitiveResearchSchema, IndustryFindingSchema, NormalizedTargetSchema,
  QualityReviewSchema, ReportSchema, SolutionDesignSchema, TechSignalSchema, type Report, type StageName } from "./schemas"
import { publicUrl, SourceRegistry } from "./sources"
import { StoreError, publicStages, type Run, type Stage, type Store } from "./store"
import { business } from "./stages/business"
import { capabilityMatrix } from "./stages/capabilities"
import { competitive } from "./stages/competitive"
import { assembleReport, compose, summaryFallback } from "./stages/compose"
import { modelList, type StageContext } from "./stages/context"
import { fetchSite, FetchSiteSchema } from "./stages/fetch-site"
import { industry } from "./stages/industry"
import { OpportunitiesSchema, opportunities } from "./stages/opportunities"
import { quality, type ReviewDraft } from "./stages/quality"
import { fallbackSolutions, solutions } from "./stages/solutions"
import { technology } from "./stages/technology"
import { normalizeTarget } from "./url-safety"
import { validateDraft } from "./validate-report"

const pipelineSchemas = {
  validate: NormalizedTargetSchema, fetch_site: FetchSiteSchema, business: BusinessProfileSchema,
  competitive: CompetitiveResearchSchema, industry: z.array(IndustryFindingSchema).max(30),
  technology: z.array(TechSignalSchema).max(30),
  opportunities: z.strictObject({
    items: OpportunitiesSchema,
    answers: z.array(z.strictObject({ questionId: z.string(), text: z.string(), kind: z.literal("user_provided") })),
  }),
  solutions: SolutionDesignSchema, quality: QualityReviewSchema, compose: ReportSchema,
}

const publicSourceRanges = {
  fetch_site: [1, 5], business: [0, 0], competitive: [6, 13], industry: [14, 18], technology: [0, 0],
}
const critical = new Set<StageName>(["validate", "fetch_site", "business", "opportunities"])
export type StageDecision = "continue" | "failed" | "budget_exhausted" | "stop"

type PipelineDependencies = {
  config: XrayConfig
  llm: Llm
  store: Store
  fetch?: typeof safeFetch
  resolve?: typeof resolvePublicAddress
  log?: StageContext["log"]
}

export function readOutput<K extends StageName>(stages: Stage[], name: K): z.output<(typeof pipelineSchemas)[K]> | undefined {
  const stage = stages.find((candidate) => candidate.name === name)
  if (stage?.status !== "done") return undefined
  return pipelineSchemas[name].safeParse(stage.output).data as z.output<(typeof pipelineSchemas)[K]> | undefined
}

function requiredOutput<K extends StageName>(stages: Stage[], name: K) {
  const output = readOutput(stages, name)
  if (!output) throw new StoreError(`missing ${name} checkpoint`)
  return output
}

function getEvidence(stages: Stage[]) {
  const site = requiredOutput(stages, "fetch_site")
  const competitors = readOutput(stages, "competitive")
  return {
    business: requiredOutput(stages, "business"),
    competitors: competitors?.competitors ?? [],
    capabilityMatrix: competitors?.capabilityMatrix ?? capabilityMatrix(site.capabilities, []),
    industry: readOutput(stages, "industry") ?? [],
    technology: readOutput(stages, "technology") ?? [],
  }
}

function buildDraft(stages: Stage[], sources: SourceRegistry, review: boolean) {
  const evidence = getEvidence(stages)
  const { items, answers } = requiredOutput(stages, "opportunities")
  const { solutions, roadmap } = readOutput(stages, "solutions") ?? fallbackSolutions(evidence.business, items)
  const draft: ReviewDraft = { ...evidence, opportunities: items, solutions, roadmap, validationQuestions: evidence.business.questions }
  return validateDraft(draft, sources.list(), evidence.technology, answers, review ? readOutput(stages, "quality") : undefined)
}

function stageDecision(stage: Stage): StageDecision {
  if (!critical.has(stage.name) || stage.status === "done") return "continue"
  return stage.error === "budget" ? "budget_exhausted" : "failed"
}

async function reuseOutput(store: Store, run: Run, name: StageName, sources: SourceRegistry) {
  if (!run.reusedFrom || !publicStages.some((stage) => stage === name)) return undefined
  const stage = name as keyof typeof publicSourceRanges
  const output = readOutput(await store.getStages(run.reusedFrom, [stage]), stage)
  if (output === undefined) return undefined
  const [start, end] = publicSourceRanges[stage]
  if (start) {
    for (const source of await store.listSources(run.reusedFrom)) {
      const position = Number(source.id.slice(1))
      if (position >= start && position <= end) sources.add(source)
    }
  }
  return output
}

async function executeStage(name: StageName, run: Run, stages: Stage[], context: StageContext,
  resolve: typeof resolvePublicAddress): Promise<unknown> {
  switch (name) {
    case "validate": {
      const target = NormalizedTargetSchema.parse(normalizeTarget(run.targetUrl))
      if (!devProxyEnabled()) await resolve(target.hostname, context.signal)
      return target
    }
    case "fetch_site":
      return fetchSite(requiredOutput(stages, "validate"), context)
    case "business": {
      const site = requiredOutput(stages, "fetch_site")
      const profile = await business(context)
      const questions = [...new Map(profile.questions.map((question) => [question.id, question])).values()]
      const clean = validateDraft({
        business: { ...profile, questions }, competitors: [], capabilityMatrix: capabilityMatrix(site.capabilities, []),
        industry: [], technology: [], validationQuestions: questions, opportunities: [],
      }, context.sources.list(), [], [])
      return { ...clean.business, questions: clean.validationQuestions.slice(0, 3) }
    }
    case "competitive":
      return competitive(requiredOutput(stages, "validate"), requiredOutput(stages, "business"),
        requiredOutput(stages, "fetch_site").capabilities, context)
    case "industry":
      return industry(requiredOutput(stages, "business"), context)
    case "technology":
      return technology(requiredOutput(stages, "fetch_site").pages)
    case "opportunities": {
      const evidence = getEvidence(stages)
      const site = requiredOutput(stages, "fetch_site")
      const supported = validateDraft({ ...evidence, validationQuestions: [], opportunities: [] },
        context.sources.list(), evidence.technology, [])
      const answers = (await context.store.getRun(run.id))?.answers ?? []
      const items = await opportunities({
        ...supported, competitive: { competitors: supported.competitors, capabilityMatrix: supported.capabilityMatrix },
        capabilities: site.capabilities, answers,
      }, context)
      return { items: validateDraft({ ...supported, opportunities: items }, context.sources.list(), evidence.technology, answers).opportunities, answers }
    }
    case "solutions": {
      const evidence = getEvidence(stages)
      return solutions(evidence.business, requiredOutput(stages, "opportunities").items, evidence.technology, context)
    }
    case "quality":
      return quality(buildDraft(stages, context.sources, false), context)
    case "compose": {
      const draft = buildDraft(stages, context.sources, true)
      const summary = await compose(draft, context)
      return assembleReport(draft, summary, stages, context.sources.list(), draft.technology,
        requiredOutput(stages, "opportunities").answers)
    }
  }
}

function deadline(run: Run) {
  return AbortSignal.timeout(Math.max(0, Date.parse(run.deadlineAt) - Date.now()))
}

export async function runStage(id: string, name: StageName, owner: string, deps: PipelineDependencies): Promise<StageDecision> {
  const { config, store, llm } = deps
  const log = deps.log ?? makeLogger(config)
  const redact = createRedactor(config)
  const run = await store.getRun(id)
  if (!run || (run.status !== "running" && run.status !== "queued")) return "stop"
  if (Date.parse(run.deadlineAt) <= Date.now()) return "failed"
  if (name === "validate") await store.startRun(id)
  const stages = await store.getStages(id)
  const previous = stages.find((stage) => stage.name === name)
  if (previous && ["done", "failed", "skipped", "skipped_budget"].includes(previous.status)) return stageDecision(previous)
  if (!(await store.beginStage(id, name, owner))) return "stop"

  const startedAt = previous?.startedAt ?? new Date().toISOString()
  const sourceList = await store.listSources(id)
  const sources = new SourceRegistry(sourceList)
  const known = new Set(sourceList.map(({ id }) => id))
  const priorAttempts = await store.listAttempts(id, name)
  const signal = deadline(run)
  const status: Stage = { name, status: "done", costUsd: 0, attempts: 0, tools: [], searches: 0, startedAt }
  let cached = false
  try {
    const reused = await reuseOutput(store, run, name, sources)
    cached = reused !== undefined
    const output = reused ?? await executeStage(name, run, stages, {
      config, store, llm, signal, sources, redact, log, fetch: deps.fetch ?? safeFetch,
      budget: {
        maxAttempts: 2 - priorAttempts.length,
        async reserve(amount) {
          signal.throwIfAborted()
          return store.reserveAttempt(id, name, modelList(config, name)[0], amount,
            config.stageBudgets[name as keyof typeof config.stageBudgets] ?? config.XRAY_RUN_BUDGET_USD)
        },
        settle: (reservation, usage, outcome) => store.settleAttempt(reservation, usage, outcome),
      },
    }, deps.resolve ?? resolvePublicAddress)
    signal.throwIfAborted()
    status.output = pipelineSchemas[name].parse(output)
  } catch (error) {
    if (error instanceof StoreError && !signal.aborted) throw error
    status.status = error instanceof BudgetExceeded ? "skipped" : "failed"
    status.error = error instanceof BudgetExceeded ? "budget"
      : signal.aborted ? "Run timed out."
        : redact(error instanceof Error ? error.message : "Stage failed.").slice(0, 500)
    if (!(error instanceof BudgetExceeded)) log(`stage ${name}`, error)
  }
  const attempts = await store.listAttempts(id, name)
  const last = attempts.at(-1)
  status.attempts = attempts.length || (!cached && !(name in config.stageMaxTokens) ? 1 : 0)
  status.model = last?.model
  status.provider = [...attempts].reverse().find(({ provider }) => provider)?.provider
  status.inputTokens = last ? attempts.reduce((total, attempt) => total + (attempt.inputTokens ?? 0), 0) : undefined
  status.outputTokens = last ? attempts.reduce((total, attempt) => total + (attempt.outputTokens ?? 0), 0) : undefined
  status.costUsd = attempts.reduce((total, attempt) => total + (attempt.costUsd ?? 0), 0)
  status.searches = attempts.reduce((total, attempt) => total + attempt.searches, 0)
  if (!cached && (name === "fetch_site" || (name === "competitive" && sources.list().some(({ origin }) => origin === "competitor_fetch")))) {
    status.tools.push("safe_fetch")
  }
  if (status.searches) status.tools.push("openrouter:web_search")
  status.completedAt = new Date().toISOString()
  status.durationMs = Math.max(0, Date.parse(status.completedAt) - Date.parse(startedAt))
  await store.saveStage(id, status, sources.list().filter((source) => !known.has(source.id)))
  return signal.aborted ? "failed" : stageDecision(status)
}

export async function finishPipeline(id: string, decision: StageDecision, deps: PipelineDependencies) {
  if (decision === "stop") return
  const { store } = deps
  const run = await store.getRun(id)
  if (!run || !["running", "queued"].includes(run.status)) return
  if (decision !== "continue" || Date.parse(run.deadlineAt) <= Date.now()) {
    await store.finishRun(id, decision === "budget_exhausted" ? decision : "failed")
    return
  }
  const stages = await store.getStages(id)
  const sources = new SourceRegistry(await store.listSources(id))
  const { items, answers } = requiredOutput(stages, "opportunities")
  const design = readOutput(stages, "solutions") ?? fallbackSolutions(requiredOutput(stages, "business"), items)
  let report: Report | undefined = readOutput(stages, "compose")
  if (!report) {
    const draft = buildDraft(stages, sources, true)
    report = assembleReport(draft, summaryFallback(draft.business.summary, items), stages, sources.list(), draft.technology, answers)
  }
  await store.finishRun(id, "completed", { report, prototype: design.prototype })
}

export async function runPipeline(id: string, deps: PipelineDependencies) {
  const owner = randomUUID()
  const run = (name: StageName) => runStage(id, name, owner, deps)
  let decision: StageDecision = "continue"
  try {
    for (const name of ["validate", "fetch_site", "business"] as const) {
      decision = await run(name)
      if (decision !== "continue") break
    }
    if (decision === "continue") {
      const parallel = await Promise.allSettled([run("competitive"), run("industry"), run("technology")])
      for (const result of parallel) {
        if (result.status === "rejected") throw result.reason
        if (result.value !== "continue") decision = result.value
      }
    }
    if (decision === "continue") {
      for (const name of ["opportunities", "solutions", "quality", "compose"] as const) {
        decision = await run(name)
        if (decision !== "continue") break
      }
    }
    await finishPipeline(id, decision, deps)
  } catch (error) {
    const log = deps.log ?? makeLogger(deps.config)
    log("pipeline", error)
    await finishPipeline(id, "failed", deps)
  }
  return deps.store.getRun(id)
}

export function prepareTarget(url: string) {
  return NormalizedTargetSchema.parse(normalizeTarget(publicUrl(url, true)))
}
