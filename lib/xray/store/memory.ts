import { randomUUID } from "node:crypto"
import { BudgetExceeded, BudgetLedger } from "../budget"
import type { Usage } from "../openrouter"
import { StageNameSchema, type StageName } from "../schemas"
import { StoreError, type Answer, type Attempt, type ConversionEvent, type FollowupIntent, type LeadInput, type NewRun, type PlanDeliveryStatus, type PlanFollowup, type Run, type Stage,
  type Store, type StoredSource, type TerminalStatus, type ContactRequest } from "./index"

export class MemoryStore implements Store {
  private readonly runs = new Map<string, Run>()
  private readonly bySlug = new Map<string, string>()
  private readonly companies = new Map<string, string>()
  private readonly stages = new Map<string, Map<StageName, Stage>>()
  private readonly owners = new Map<string, string>()
  private readonly sources = new Map<string, Map<string, StoredSource>>()
  private readonly attempts = new Map<string, Attempt & { runId: string; createdAt: string }>()
  private readonly limits = new Map<string, { expires: number; count: number }>()
  private readonly leads = new Map<string, LeadInput>()
  private readonly followups = new Map<string, LeadInput & { consentedAt: string }>()
  private readonly planFollowups = new Map<string, PlanFollowup & {
    reportConsentAt: string
    marketingConsentAt: string | null
    status: PlanDeliveryStatus
  }>()
  private readonly events: { id: string; type: ConversionEvent }[] = []

  private run(id: string) {
    const run = this.runs.get(id)
    if (!run) throw new StoreError("run lookup")
    return run
  }

  private charged(attempt: Attempt) {
    return attempt.costUsd ?? (attempt.outcome === "rejected" ? 0 : attempt.reservedUsd)
  }

  async spendSince(iso: string) {
    return this.spend(iso)
  }

  private spend(iso: string) {
    return [...this.attempts.values()].reduce((total, attempt) =>
      attempt.createdAt >= iso ? total + this.charged(attempt) : total, 0)
  }

  async rateHit(key: string, seconds: number, max: number) {
    const now = Date.now()
    const hit = this.limits.get(key)
    if (!hit || hit.expires <= now) {
      this.limits.set(key, { expires: now + seconds * 1_000, count: 1 })
      return true
    }
    if (hit.count >= max) return false
    hit.count++
    return true
  }

  async rateAvailable(key: string, _seconds: number, max: number) {
    const hit = this.limits.get(key)
    return !hit || hit.expires <= Date.now() || hit.count < max
  }

  async findRecentRun(domain: string, days: number) {
    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString()
    const run = [...this.runs.values()].filter((run) => run.domain === domain && run.status === "completed"
      && !run.reusedFrom && run.createdAt >= cutoff && run.expiresAt > new Date().toISOString())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    return run && { id: run.id, createdAt: run.createdAt }
  }

  async createRun(input: NewRun) {
    const now = new Date()
    const timestamp = now.toISOString()
    const active = [...this.runs.values()].reduce((total, run) => {
      if (!["queued", "running"].includes(run.status) || run.deadlineAt <= timestamp) return total
      const charged = [...this.attempts.values()].filter(({ runId }) => runId === run.id)
        .reduce((sum, attempt) => sum + this.charged(attempt), 0)
      return total + Math.max(0, run.budgetUsd - charged)
    }, 0)
    const day = timestamp.slice(0, 10) + "T00:00:00.000Z"
    const month = timestamp.slice(0, 7) + "-01T00:00:00.000Z"
    if (this.spend(day) + active + input.budgetUsd > input.dailyLimit + 1e-10 ||
        this.spend(month) + active + input.budgetUsd > input.monthlyLimit + 1e-10) throw new BudgetExceeded()
    if (this.bySlug.has(input.slug)) throw new StoreError("duplicate slug")
    if (!this.companies.has(input.domain)) this.companies.set(input.domain, randomUUID())
    const run: Run = {
      id: randomUUID(), companyId: this.companies.get(input.domain)!, slug: input.slug, status: "queued",
      domain: input.domain, targetUrl: input.targetUrl, budgetUsd: input.budgetUsd, costUsd: 0,
      ipHash: input.ipHash, userContext: {}, leadId: null, answers: [], reusedFrom: input.reusedFrom ?? null,
      unlockedAt: null, createdAt: timestamp, expiresAt: new Date(+now + input.cacheDays * 86_400_000).toISOString(),
      deadlineAt: new Date(+now + input.timeoutSeconds * 1_000).toISOString(),
    }
    this.runs.set(run.id, run)
    this.bySlug.set(run.slug, run.id)
    this.stages.set(run.id, new Map(StageNameSchema.options.map((name) => [
      name, { name, status: "pending", costUsd: 0, attempts: 0, tools: [], searches: 0 },
    ])))
    return structuredClone(run)
  }

  async getRun(id: string) {
    return structuredClone(this.runs.get(id))
  }

  async getRunBySlug(slug: string) {
    const id = this.bySlug.get(slug)
    return id ? this.getRun(id) : undefined
  }

  async startRun(id: string) {
    const run = this.run(id)
    if (run.status === "queued") {
      run.status = "running"
      run.startedAt = new Date().toISOString()
    }
  }

  async finishRun(id: string, status: TerminalStatus, artifacts?: Pick<Run, "report" | "prototype">) {
    const run = this.run(id)
    if (!["queued", "running"].includes(run.status)) return
    run.status = status
    run.completedAt = new Date().toISOString()
    if (artifacts) Object.assign(run, structuredClone(artifacts))
    for (const stage of this.stages.get(id)?.values() ?? []) {
      if (stage.status === "pending" || stage.status === "running") {
        stage.status = "skipped"
        stage.error = status === "budget_exhausted" ? "budget" : "Run ended."
        stage.completedAt = run.completedAt
      }
    }
  }

  async getStages(id: string, names?: readonly StageName[]) {
    return structuredClone([...(this.stages.get(id)?.values() ?? [])].filter(({ name }) => !names || names.includes(name)))
  }

  async beginStage(id: string, name: StageName, owner: string) {
    const stage = this.stages.get(id)?.get(name)
    if (!stage || this.run(id).status !== "running") return false
    const key = `${id}:${name}`
    if (stage.status === "pending") {
      stage.status = "running"
      stage.startedAt = new Date().toISOString()
      this.owners.set(key, owner)
      return true
    }
    return stage.status === "running" && this.owners.get(key) === owner
  }

  async saveStage(id: string, stage: Stage, sources: StoredSource[] = []) {
    const stages = this.stages.get(id)
    if (stages?.get(stage.name)?.status !== "running") return
    const current = this.sources.get(id) ?? new Map()
    for (const source of sources) current.set(source.id, structuredClone(source))
    this.sources.set(id, current)
    stages.set(stage.name, structuredClone(stage))
  }

  async listSources(id: string) {
    return structuredClone([...(this.sources.get(id)?.values() ?? [])])
  }

  async listAttempts(id: string, name?: StageName) {
    return structuredClone([...this.attempts.values()].filter((attempt) => attempt.runId === id && (!name || name === attempt.name)))
  }

  async reserveAttempt(id: string, name: StageName, model: string, amount: number, stageCap: number) {
    const run = this.run(id)
    if (run.status !== "running" || Date.parse(run.deadlineAt) <= Date.now()) throw new StoreError("inactive reservation")
    const attempts = [...this.attempts.values()].filter(({ runId }) => runId === id)
    if (attempts.filter((attempt) => attempt.name === name).length >= 2) throw new StoreError("attempt limit")
    const ledger = new BudgetLedger(run.budgetUsd, { [name]: stageCap })
    ledger.reserve(name, amount)
    for (const attempt of attempts) ledger.reserve(attempt.name, this.charged(attempt))
    const reservation = randomUUID()
    this.attempts.set(reservation, { id: reservation, runId: id, name, model, reservedUsd: amount,
      outcome: "pending", searches: 0, createdAt: new Date().toISOString() })
    return reservation
  }

  async settleAttempt(id: string, usage: Usage, outcome: Exclude<Attempt["outcome"], "pending">) {
    const attempt = this.attempts.get(id)
    if (!attempt || attempt.outcome !== "pending") return
    if (usage.generationId && [...this.attempts.values()].some((other) => other.generationId === usage.generationId)) {
      Object.assign(attempt, { outcome: "rejected", costUsd: 0 })
      return
    }
    Object.assign(attempt, usage, { outcome })
    this.run(attempt.runId).costUsd += usage.costUsd ?? 0
  }

  async saveAnswers(id: string, answers: Answer[]) {
    const run = this.run(id)
    run.answers = structuredClone(answers)
    run.userContext = { answers: structuredClone(answers) }
  }

  async saveLead(id: string, input: LeadInput) {
    const run = this.run(id)
    if (run.leadId) return { created: false }
    run.leadId = randomUUID()
    run.unlockedAt = new Date().toISOString()
    this.leads.set(run.leadId, structuredClone(input))
    await this.addEvent(id, "lead_submitted")
    await this.addEvent(id, "report_unlocked")
    return { created: true }
  }

  readonly contactRequests: ContactRequest[] = []

  async saveContactRequest(input: ContactRequest) {
    this.contactRequests.push(structuredClone(input))
  }

  async saveFollowup(domain: string, input: LeadInput, runId?: string, intent: FollowupIntent = "contact", plan?: PlanFollowup) {
    const key = `${runId ?? domain}:${intent}:${input.email}`
    if (this.followups.has(key)) return false
    const consentedAt = new Date().toISOString()
    this.followups.set(key, structuredClone({ ...input, consentedAt }))
    if (plan && runId) {
      this.planFollowups.set(`${runId}:${plan.receipt}`, structuredClone({
        ...plan, reportConsentAt: consentedAt, marketingConsentAt: plan.marketingConsent ? consentedAt : null, status: "pending",
      }))
    }
    if (runId) await this.addEvent(runId, intent === "report_email" ? "report_email_requested" : "contact_requested")
    if (plan?.marketingConsent && runId) await this.addEvent(runId, "marketing_consent_given")
    return true
  }

  async getPlanDelivery(runId: string, receipt: string) {
    return this.planFollowups.get(`${runId}:${receipt}`)?.status
  }

  async finishPlanDelivery(runId: string, receipt: string, status: Exclude<PlanDeliveryStatus, "pending">) {
    const row = this.planFollowups.get(`${runId}:${receipt}`)
    if (row?.status !== "pending") return
    row.status = status
    await this.addEvent(runId, status === "sent" ? "report_email_sent" : "report_email_failed")
  }

  async addEvent(id: string, type: ConversionEvent) {
    this.events.push({ id, type })
  }
}
