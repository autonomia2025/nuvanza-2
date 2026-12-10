import { describe, expect, it } from "vitest"
import {
  BusinessProfileSchema, ClaimSchema, OpportunitySchema, PrototypeConfigSchema,
  PrototypeModuleSchema, ReportSchema, SitePagesSchema, StageNameSchema, StageStatusSchema,
  type PrototypeConfig, type Report,
} from "./schemas"

const observed = { text: "Hay un catálogo de servicios.", kind: "observed", sourceIds: ["home"] } as const
const business = {
  name: observed, summary: observed, businessModel: observed, offerings: [observed],
  positioning: observed, market: observed, location: observed, questions: [],
}
const prototype: PrototypeConfig = {
  schemaVersion: 1,
  company: { name: "Empresa de ejemplo", accent: "signal" },
  archetypes: ["commercial_management"],
  terminology: { deal: "Cotización" },
  nav: [{ label: "Cotizaciones", moduleId: "sales" }],
  modules: [{
    id: "sales", title: "Cotizaciones", type: "pipeline",
    columns: ["Recibida"],
    deals: [{ title: "Cotización A", company: "Ejemplo", column: "Recibida", amount: 120_000, simulated: true }],
  }],
  scenarios: [{
    id: "first-deal", title: "Revisar una cotización",
    steps: [{ moduleId: "sales", instruction: "Abre la primera cotización." }],
  }],
  opportunityIds: ["quote-flow"],
}

const horizon = { objective: "Reducir la digitación.", actions: ["Validar el flujo."], opportunityIds: [] }
const report: Report = {
  executiveSummary: { ...observed, sourceIds: ["home"] },
  business: BusinessProfileSchema.parse(business),
  competitors: [],
  capabilityMatrix: { rows: {} },
  industry: [],
  technology: [],
  opportunities: [],
  solutions: [],
  roadmap: { shortTerm: horizon, mediumTerm: horizon, longTerm: horizon },
  validationQuestions: [],
  sources: [{
    id: "home", url: "https://empresa.cl/", title: "Inicio", origin: "site_fetch", retrievedAt: "2026-12-10T00:00:00Z",
  }],
  stageNotes: [{ stage: "industry", status: "skipped_budget", detail: "Se alcanzó el tope de gasto." }],
}

describe("research schemas", () => {
  it("validates epistemic requirements, scores and stage statuses", () => {
    expect(ClaimSchema.safeParse(observed).success).toBe(true)
    expect(ClaimSchema.safeParse({ ...observed, sourceIds: [] }).success).toBe(false)
    expect(ClaimSchema.safeParse({ ...observed, kind: "ai_hypothesis" }).success).toBe(false)
    const opportunity = {
      id: "quote-flow", title: "Centralizar cotizaciones", problem: observed,
      hypothesis: { ...observed, kind: "ai_hypothesis", rationale: "El catálogo enumera múltiples servicios." },
      impact: 5, effort: 1, evidence: [observed], archetypes: ["commercial_management"],
    }
    expect(OpportunitySchema.safeParse(opportunity).success).toBe(true)
    expect(OpportunitySchema.safeParse({ ...opportunity, impact: 6 }).success).toBe(false)
    expect(OpportunitySchema.safeParse({ ...opportunity, effort: 2.5 }).success).toBe(false)
    expect(StageNameSchema.safeParse("compose").success).toBe(true)
    expect(StageStatusSchema.safeParse("complete").success).toBe(false)
  })

  it("bounds the number of site pages and consultative questions", () => {
    const page = { url: "https://empresa.cl/", title: "", description: "", headings: [], text: "", links: [] }
    expect(SitePagesSchema.safeParse([page]).success).toBe(true)
    expect(SitePagesSchema.safeParse(Array.from({ length: 6 }, () => page)).success).toBe(false)
    const questions = Array.from({ length: 4 }, (_, index) => ({ id: String(index), question: "¿Cómo cotizan?" }))
    expect(BusinessProfileSchema.safeParse({ ...business, questions: questions.slice(1) }).success).toBe(true)
    expect(BusinessProfileSchema.safeParse({ ...business, questions }).success).toBe(false)
  })

  it("checks report citations, competitor URLs and the executive-summary word limit", () => {
    expect(ReportSchema.safeParse(report).success).toBe(true)
    expect(ReportSchema.safeParse({ ...report, sources: [] }).success).toBe(false)
    expect(ReportSchema.safeParse({
      ...report, executiveSummary: { ...observed, kind: "documented_trend" },
    }).success).toBe(false)
    expect(ReportSchema.safeParse({
      ...report, executiveSummary: { ...observed, text: "palabra ".repeat(121) },
    }).success).toBe(false)
    expect(ReportSchema.safeParse({
      ...report,
      competitors: [{ id: "other", name: "Otra", url: "https://otra.cl/", positioning: observed, capabilities: {} }],
    }).success).toBe(false)
  })
})

describe("PrototypeConfig", () => {
  it("requires bounded, typed modules, sample data, and references", () => {
    expect(PrototypeConfigSchema.parse(prototype)).toEqual(prototype)
    expect(PrototypeConfigSchema.safeParse({ ...prototype, schemaVersion: 2 }).success).toBe(false)
    expect(PrototypeConfigSchema.safeParse({ ...prototype, opportunityIds: [] }).success).toBe(false)
    expect(PrototypeConfigSchema.safeParse({ ...prototype, modules: [prototype.modules[0], prototype.modules[0]] }).success).toBe(false)
    expect(PrototypeConfigSchema.safeParse({
      ...prototype, nav: [{ label: "Ventas", moduleId: "missing" }],
    }).success).toBe(false)
    expect(PrototypeConfigSchema.safeParse({
      ...prototype, scenarios: [{ id: "demo", title: "Demo", steps: [{ moduleId: "missing", instruction: "Abre ventas." }] }],
    }).success).toBe(false)
  })

  it.each([
    ["contacts", "contacts", { name: "Ana", company: "Ejemplo", role: "Compras" }],
    ["doc_inbox", "documents", { name: "Orden", documentType: "PDF", status: "new" }],
    ["extraction", "fields", { label: "Importe", value: "100" }],
    ["ops_board", "tasks", { title: "Despacho", assignee: "Ana", status: "queued" }],
    ["tracking", "shipments", { reference: "A1", location: "Santiago", status: "in_transit" }],
    ["kpi_dashboard", "metrics", { label: "Entregas", value: 5, unit: "pedidos" }],
    ["alerts", "alerts", { title: "Aviso", message: "Revisa el pedido.", severity: "warning" }],
    ["agent_chat", "messages", { role: "agent", text: "Hay tres pedidos." }],
    ["automation_flow", "steps", { title: "Nuevo pedido", description: "Se recibe un pedido.", kind: "trigger" }],
    ["integrations_map", "connections", { from: "ERP", to: "CRM", purpose: "Enviar cotizaciones." }],
  ] as const)("%s sample data requires simulated: true", (type, field, sample) => {
    const base = { id: "demo", title: "Demostración", type }
    expect(PrototypeModuleSchema.safeParse({ ...base, [field]: [{ ...sample, simulated: true }] }).success).toBe(true)
    expect(PrototypeModuleSchema.safeParse({ ...base, [field]: [sample] }).success).toBe(false)
    expect(PrototypeModuleSchema.safeParse({ ...base, [field]: [{ ...sample, simulated: false }] }).success).toBe(false)
  })

  it.each(["<b>HTML</b>", "a > b", "http://empresa.cl", "HTTPS://empresa.cl", "JaVaScRiPt:alert(1)", "(//empresa.cl)"])(
    "rejects unsafe text in a nested prototype field (%s)", (instruction) => {
      const [scenario] = prototype.scenarios
      expect(PrototypeConfigSchema.safeParse({
        ...prototype,
        scenarios: [{ ...scenario, steps: [{ moduleId: "sales", instruction }] }],
      }).success).toBe(false)
    },
  )

  it("rejects URLs in terminology keys, unknown fields, and free-form accents", () => {
    expect(PrototypeConfigSchema.safeParse({ ...prototype, terminology: { "https://empresa.cl": "CRM" } }).success).toBe(false)
    expect(PrototypeConfigSchema.safeParse({
      ...prototype, company: { name: "Nuvanza", accent: "#FF5926" },
    }).success).toBe(false)
    expect(PrototypeConfigSchema.safeParse({
      ...prototype, modules: [{ ...prototype.modules[0], url: "https://empresa.cl" }],
    }).success).toBe(false)
  })
})
