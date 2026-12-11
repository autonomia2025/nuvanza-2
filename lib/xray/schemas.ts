import { z } from "zod"

const id = z.string().min(1).max(80)
const webUrl = z.url({ protocol: /^https?$/ })
const hostname = z.string().min(1).max(253)
const prose = z.string().trim().min(1).max(2_000)
const label = z.string().trim().min(1).max(160)
const sourceIds = z.array(id).max(30)
const dateTime = z.iso.datetime({ offset: true })
const money = z.number().nonnegative().max(9_999.999999)

export const EpistemicKindSchema = z.enum([
  "observed",
  "user_provided",
  "documented_trend",
  "ai_hypothesis",
  "unknown",
])

export const ClaimSchema = z.strictObject({
  text: prose,
  kind: EpistemicKindSchema,
  sourceIds,
  rationale: prose.optional(),
}).superRefine((claim, ctx) => {
  if ((claim.kind === "observed" || claim.kind === "documented_trend") && !claim.sourceIds.length) {
    ctx.addIssue({ code: "custom", path: ["sourceIds"], message: "This claim needs at least one source." })
  }
  if (claim.kind === "ai_hypothesis" && !claim.rationale) {
    ctx.addIssue({ code: "custom", path: ["rationale"], message: "A hypothesis needs a rationale." })
  }
})

export const NormalizedTargetSchema = z.strictObject({
  url: webUrl,
  hostname,
  registrableDomain: hostname,
})

export const SiteHeadersSchema = z.strictObject({
  "content-type": z.string().max(2_048).optional(),
  "server": z.string().max(2_048).optional(),
  "x-powered-by": z.string().max(2_048).optional(),
  "x-generator": z.string().max(2_048).optional(),
  "cf-ray": z.string().max(2_048).optional(),
  "x-vercel-id": z.string().max(2_048).optional(),
  "x-nf-request-id": z.string().max(2_048).optional(),
  "x-amz-cf-id": z.string().max(2_048).optional(),
  via: z.string().max(2_048).optional(),
})

export const SitePageSchema = z.strictObject({
  url: webUrl,
  title: z.string().max(300),
  description: z.string().max(500),
  headings: z.array(z.strictObject({
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    text: z.string().min(1).max(300),
  })).max(60),
  text: z.string().max(12_000),
  links: z.array(z.strictObject({ url: webUrl, text: z.string().max(200) })).max(100),
  generator: z.string().max(200).optional(),
  headers: SiteHeadersSchema.optional(),
})

export const SitePagesSchema = z.array(SitePageSchema).min(1).max(5)

export const ValidationQuestionSchema = z.strictObject({
  id,
  question: prose,
  rationale: prose.optional(),
  opportunityIds: z.array(id).max(20).optional(),
})

export const BusinessProfileSchema = z.strictObject({
  name: ClaimSchema,
  summary: ClaimSchema,
  businessModel: ClaimSchema,
  offerings: z.array(ClaimSchema).max(20),
  positioning: ClaimSchema,
  market: ClaimSchema,
  location: ClaimSchema,
  questions: z.array(ValidationQuestionSchema).max(3),
})

export const CapabilityStatusSchema = z.enum(["observed", "not_observed", "unknown"])

export const CapabilityAssessmentSchema = z.strictObject({
  status: CapabilityStatusSchema,
  evidence: z.array(ClaimSchema).max(10),
}).refine(
  (assessment) => assessment.status !== "observed" || assessment.evidence.some(({ kind }) => kind === "observed"),
  { path: ["evidence"], message: "An observed capability needs observed evidence." },
)

const capabilityKey = z.string().min(1).max(80).regex(/^[a-z][a-z0-9_]*$/)

export const CompetitorSchema = z.strictObject({
  id,
  name: label,
  url: webUrl,
  positioning: ClaimSchema,
  capabilities: z.record(capabilityKey, CapabilityAssessmentSchema),
})

export const CapabilityMatrixSchema = z.strictObject({
  rows: z.record(capabilityKey, z.strictObject({
    label,
    company: CapabilityAssessmentSchema,
    competitors: z.record(id, CapabilityAssessmentSchema),
  })),
})

export const IndustryFindingSchema = z.strictObject({
  id,
  type: z.enum(["trend", "case", "automation"]),
  region: label,
  claim: ClaimSchema,
  sourceIds,
})

export const TechSignalSchema = z.strictObject({
  name: label,
  category: label,
  evidence: z.strictObject({
    pattern: label,
    location: z.enum(["html", "header"]),
  }),
  url: webUrl,
  sourceIds: sourceIds.min(1),
})

export const ArchetypeSchema = z.enum([
  "commercial_management",
  "document_management",
  "operations_logistics",
  "business_intelligence",
  "ai_agents",
  "automation",
])

export const OpportunitySchema = z.strictObject({
  id,
  title: label,
  problem: ClaimSchema,
  hypothesis: ClaimSchema.refine(({ kind }) => kind === "ai_hypothesis", { path: ["kind"] }),
  impact: z.number().int().min(1).max(5),
  effort: z.number().int().min(1).max(5),
  evidence: z.array(ClaimSchema).max(20),
  archetypes: z.array(ArchetypeSchema).min(1).max(6),
})

export const SolutionConceptSchema = z.strictObject({
  id,
  title: label,
  opportunityIds: z.array(id).min(1).max(20),
  flow: z.array(z.strictObject({ title: label, description: prose })).min(1).max(12),
  integrations: z.array(z.strictObject({ name: label, purpose: prose })).max(12),
  archetype: ArchetypeSchema,
})

const horizon = z.strictObject({
  objective: prose,
  actions: z.array(prose).min(1).max(10),
  opportunityIds: z.array(id).max(20),
})

export const RoadmapSchema = z.strictObject({
  shortTerm: horizon,
  mediumTerm: horizon,
  longTerm: horizon,
})

export const SourceSchema = z.strictObject({
  id,
  url: webUrl,
  title: label,
  origin: z.enum(["site_fetch", "web_search", "competitor_fetch"]),
  retrievedAt: dateTime,
})

export const StageNameSchema = z.enum([
  "validate", "fetch_site", "business", "competitive", "industry",
  "technology", "opportunities", "solutions", "quality", "compose",
])

export const StageStatusSchema = z.enum(["pending", "running", "done", "failed", "skipped", "skipped_budget"])
export const RunStatusSchema = z.enum(["queued", "running", "completed", "failed", "budget_exhausted"])

export const ResearchStageSchema = z.strictObject({
  name: StageNameSchema,
  status: StageStatusSchema,
  model: label.optional(),
  provider: label.optional(),
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  costUsd: money,
  tools: z.array(label).max(20),
  durationMs: z.number().int().nonnegative().optional(),
  attempts: z.number().int().min(0).max(2),
  error: prose.optional(),
})

export const ResearchRunSchema = z.strictObject({
  id: z.uuid(),
  companyId: z.uuid(),
  slug: id,
  status: RunStatusSchema,
  budgetUsd: money,
  costUsd: money,
  ipHash: label.nullable(),
  userContext: z.record(z.string(), z.json()),
  leadId: z.uuid().nullable(),
  reusedFrom: z.uuid().nullable(),
  createdAt: dateTime,
  expiresAt: dateTime,
  unlockedAt: dateTime.nullable(),
})

export const QualityReviewSchema = z.strictObject({
  corrections: z.array(z.strictObject({ claimPath: label, replacement: ClaimSchema })).max(15),
  questions: z.array(ValidationQuestionSchema).max(8),
})

export const ReportSchema = z.strictObject({
  executiveSummary: ClaimSchema.refine(
    ({ text }) => text.split(/\s+/u).length <= 120,
    { path: ["text"], message: "The executive summary can contain up to 120 words." },
  ),
  business: BusinessProfileSchema,
  competitors: z.array(CompetitorSchema).max(5),
  capabilityMatrix: CapabilityMatrixSchema,
  industry: z.array(IndustryFindingSchema).max(30),
  technology: z.array(TechSignalSchema).max(30),
  opportunities: z.array(OpportunitySchema).max(20),
  solutions: z.array(SolutionConceptSchema).max(20),
  roadmap: RoadmapSchema,
  validationQuestions: z.array(ValidationQuestionSchema).max(20),
  sources: z.array(SourceSchema).max(100),
  stageNotes: z.array(z.strictObject({ stage: StageNameSchema, status: StageStatusSchema, detail: prose })).max(10),
}).superRefine((report, ctx) => {
  const sources = new Map(report.sources.map((source) => [source.id, source]))
  if (sources.size !== report.sources.length) {
    ctx.addIssue({ code: "custom", path: ["sources"], message: "Source IDs must be unique." })
  }

  // Claims and other cited findings share the same sourceIds field throughout the report.
  function checkCitations(value: unknown, path: (string | number)[]): void {
    if (Array.isArray(value)) {
      value.forEach((item, index) => checkCitations(item, [...path, index]))
      return
    }
    if (!value || typeof value !== "object") return

    if ("sourceIds" in value && Array.isArray(value.sourceIds)) {
      const ids: unknown[] = value.sourceIds
      if (ids.some((sourceId) => typeof sourceId !== "string" || !sources.has(sourceId))) {
        ctx.addIssue({ code: "custom", path: [...path, "sourceIds"], message: "References an unknown source." })
      } else if (
        "kind" in value && value.kind === "documented_trend"
        && !ids.some((sourceId) => sources.get(String(sourceId))?.origin !== "site_fetch")
      ) {
        ctx.addIssue({ code: "custom", path: [...path, "sourceIds"], message: "A documented trend needs an external source." })
      }
    }

    for (const [key, item] of Object.entries(value)) {
      if (key !== "sourceIds") checkCitations(item, [...path, key])
    }
  }

  checkCitations(report, [])
  const citedUrls = new Set(report.sources.map(({ url }) => url))
  report.competitors.forEach(({ url }, index) => {
    if (!citedUrls.has(url)) {
      ctx.addIssue({ code: "custom", path: ["competitors", index, "url"], message: "Competitor URL must be cited." })
    }
  })
  report.technology.forEach((signal, index) => {
    if (!signal.sourceIds.some((sourceId) => sources.get(sourceId)?.url === signal.url)) {
      ctx.addIssue({ code: "custom", path: ["technology", index, "url"], message: "Technology evidence must cite its URL." })
    }
  })
})

export function safeText(maxLength: number) {
  return z.string().trim().min(1).max(maxLength).refine(
    (value) => !/[<>\u0000-\u001f\u007f]|[a-z][a-z\d+.-]*:\/\/|(?:https?|javascript|vbscript|data|file|blob|mailto|tel):|\/\/\S/iu.test(value),
    "Use plain text without HTML or URLs.",
  )
}

const prototypeId = safeText(48).regex(/^[a-z0-9][a-z0-9_-]*$/)
const short = safeText(60)
const detail = safeText(240)
const simulated = z.literal(true)
const moduleBase = { id: prototypeId, title: short }

export const PrototypeModuleSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...moduleBase,
    type: z.literal("pipeline"),
    columns: z.array(short).min(1).max(6),
    deals: z.array(z.strictObject({
      title: short, company: short, column: short, amount: z.number().min(0).max(1e9), simulated,
    })).max(24),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("contacts"),
    contacts: z.array(z.strictObject({ name: short, company: short, role: short, simulated })).max(24),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("doc_inbox"),
    documents: z.array(z.strictObject({
      name: short, documentType: short, status: z.enum(["new", "review", "processed"]), simulated,
    })).max(20),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("extraction"),
    fields: z.array(z.strictObject({ label: short, value: safeText(120), simulated })).max(20),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("ops_board"),
    tasks: z.array(z.strictObject({
      title: short, assignee: short, status: z.enum(["queued", "in_progress", "done"]), simulated,
    })).max(24),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("tracking"),
    shipments: z.array(z.strictObject({
      reference: short, location: short, status: z.enum(["pending", "in_transit", "delivered"]), simulated,
    })).max(20),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("kpi_dashboard"),
    metrics: z.array(z.strictObject({
      label: short, value: z.number().min(-1e9).max(1e9), unit: safeText(16), simulated,
    })).max(12),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("alerts"),
    alerts: z.array(z.strictObject({
      title: short, message: detail, severity: z.enum(["info", "warning", "critical"]), simulated,
    })).max(20),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("agent_chat"),
    messages: z.array(z.strictObject({
      role: z.enum(["user", "agent"]), text: safeText(480), simulated,
    })).max(16),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("automation_flow"),
    steps: z.array(z.strictObject({
      title: short, description: detail, kind: z.enum(["trigger", "action", "decision"]), simulated,
    })).min(1).max(12),
  }),
  z.strictObject({
    ...moduleBase,
    type: z.literal("integrations_map"),
    connections: z.array(z.strictObject({
      from: short, to: short, purpose: detail, simulated,
    })).max(16),
  }),
])

export const PrototypeAccentSchema = z.enum(["signal", "teal", "blue", "plum", "olive"])

export const PrototypeConfigSchema = z.strictObject({
  schemaVersion: z.literal(1),
  company: z.strictObject({ name: short, accent: PrototypeAccentSchema }),
  archetypes: z.array(ArchetypeSchema).min(1).max(3),
  nav: z.array(z.strictObject({ label: short, moduleId: prototypeId })).min(1).max(6),
  terminology: z.record(prototypeId, short).refine((terms) => Object.keys(terms).length <= 24),
  modules: z.array(PrototypeModuleSchema).min(1).max(11),
  scenarios: z.array(z.strictObject({
    id: prototypeId,
    title: short,
    opportunityIds: z.array(prototypeId).min(1).max(20).optional(),
    steps: z.array(z.strictObject({ moduleId: prototypeId, instruction: detail })).min(1).max(10),
  })).min(1).max(4),
  opportunityIds: z.array(prototypeId).min(1).max(20),
}).superRefine((config, ctx) => {
  const moduleIds = new Set(config.modules.map(({ id }) => id))
  if (moduleIds.size !== config.modules.length) {
    ctx.addIssue({ code: "custom", path: ["modules"], message: "Module IDs must be unique." })
  }
  for (const key of ["archetypes", "opportunityIds"] as const) {
    if (new Set(config[key]).size !== config[key].length) {
      ctx.addIssue({ code: "custom", path: [key], message: "Entries must be unique." })
    }
  }
  if (new Set(config.scenarios.map(({ id }) => id)).size !== config.scenarios.length) {
    ctx.addIssue({ code: "custom", path: ["scenarios"], message: "Scenario IDs must be unique." })
  }
  config.nav.forEach(({ moduleId }, index) => {
    if (!moduleIds.has(moduleId)) {
      ctx.addIssue({ code: "custom", path: ["nav", index, "moduleId"], message: "Unknown module ID." })
    }
  })
  config.scenarios.forEach(({ steps }, scenario) => {
    const ids = config.scenarios[scenario].opportunityIds
    if (ids && (new Set(ids).size !== ids.length || ids.some((id) => !config.opportunityIds.includes(id)))) {
      ctx.addIssue({ code: "custom", path: ["scenarios", scenario, "opportunityIds"], message: "Use distinct opportunities from the prototype." })
    }
    steps.forEach(({ moduleId }, step) => {
      if (!moduleIds.has(moduleId)) {
        ctx.addIssue({ code: "custom", path: ["scenarios", scenario, "steps", step, "moduleId"], message: "Unknown module ID." })
      }
    })
  })
  config.modules.forEach((module, index) => {
    if (module.type !== "pipeline") return
    const columns = new Set(module.columns)
    module.deals.forEach(({ column }, deal) => {
      if (!columns.has(column)) {
        ctx.addIssue({ code: "custom", path: ["modules", index, "deals", deal, "column"], message: "Unknown pipeline column." })
      }
    })
  })
})

export const CompetitiveResearchSchema = z.strictObject({
  competitors: z.array(CompetitorSchema).max(5),
  capabilityMatrix: CapabilityMatrixSchema,
})

export const SolutionDesignSchema = z.strictObject({
  solutions: z.array(SolutionConceptSchema).max(20),
  roadmap: RoadmapSchema,
  prototype: PrototypeConfigSchema,
})

export type EpistemicKind = z.infer<typeof EpistemicKindSchema>
export type Claim = z.infer<typeof ClaimSchema>
export type NormalizedTarget = z.infer<typeof NormalizedTargetSchema>
export type SiteHeaders = z.infer<typeof SiteHeadersSchema>
export type SitePage = z.infer<typeof SitePageSchema>
export type SitePages = z.infer<typeof SitePagesSchema>
export type ValidationQuestion = z.infer<typeof ValidationQuestionSchema>
export type BusinessProfile = z.infer<typeof BusinessProfileSchema>
export type CapabilityStatus = z.infer<typeof CapabilityStatusSchema>
export type CapabilityAssessment = z.infer<typeof CapabilityAssessmentSchema>
export type Competitor = z.infer<typeof CompetitorSchema>
export type CapabilityMatrix = z.infer<typeof CapabilityMatrixSchema>
export type IndustryFinding = z.infer<typeof IndustryFindingSchema>
export type TechSignal = z.infer<typeof TechSignalSchema>
export type Archetype = z.infer<typeof ArchetypeSchema>
export type Opportunity = z.infer<typeof OpportunitySchema>
export type SolutionConcept = z.infer<typeof SolutionConceptSchema>
export type Roadmap = z.infer<typeof RoadmapSchema>
export type Source = z.infer<typeof SourceSchema>
export type Report = z.infer<typeof ReportSchema>
export type StageName = z.infer<typeof StageNameSchema>
export type StageStatus = z.infer<typeof StageStatusSchema>
export type RunStatus = z.infer<typeof RunStatusSchema>
export type ResearchStage = z.infer<typeof ResearchStageSchema>
export type ResearchRun = z.infer<typeof ResearchRunSchema>
export type QualityReview = z.infer<typeof QualityReviewSchema>
export type PrototypeModule = z.infer<typeof PrototypeModuleSchema>
export type PrototypeAccent = z.infer<typeof PrototypeAccentSchema>
export type PrototypeConfig = z.infer<typeof PrototypeConfigSchema>
export type CompetitiveResearch = z.infer<typeof CompetitiveResearchSchema>
export type SolutionDesign = z.infer<typeof SolutionDesignSchema>
