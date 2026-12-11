import { describe, expect, it } from "vitest"
import type { BusinessProfile, Claim, Competitor, Report, TechSignal } from "./schemas"
import { capabilityMatrix } from "./stages/capabilities"
import type { StoredSource } from "./store"
import { asQuestion, isInternalFigureSupported, validateReport } from "./validate-report"

const source = (id: string, url: string, origin: StoredSource["origin"], excerpt?: string): StoredSource =>
  ({ id, url, title: "Example", origin, excerpt, retrievedAt: "2026-12-10T00:00:00Z" })
const site = source("S1", "https://empresa.cl/", "site_fetch", "Somos 40 empleados en Santiago. Nuestros costos en 2026 son $500.000.")
const search = source("S6", "https://rival.cl/", "web_search", "Arriendo de grúas en Santiago")
const observed = (text: string, sourceIds = ["S1"]): Claim => ({ text, kind: "observed", sourceIds })
const competitor = (id: string, url: string): Competitor =>
  ({ id, url, name: "Rival", positioning: observed("Arriendo de grúas", ["S6"]), capabilities: {} })
const technology: TechSignal = {
  name: "WordPress", category: "CMS", evidence: { pattern: "wp-content", location: "html" }, url: site.url, sourceIds: ["S1"],
}
const horizon = { objective: "Validar arriendo", actions: ["Revisar cotizaciones"], opportunityIds: [] }
const business: BusinessProfile = {
  name: observed("Empresa"),
  summary: observed("40 empleados en Santiago."),
  businessModel: observed("100 empleados en Santiago."),
  positioning: observed("Arriendo de grúas", ["S999"]),
  offerings: [],
  market: { kind: "documented_trend", text: "Arriendo en la región", sourceIds: ["S1", "S999"] },
  location: { kind: "unknown", text: "Cobertura fuera de Santiago", sourceIds: [] },
  questions: [],
}
const report: Omit<Report, "sources"> = {
  business, executiveSummary: observed("Arriendo de grúas", ["S1", "S999"]),
  competitors: [competitor("C1", search.url), competitor("C2", "https://inventada.cl/"), competitor("C3", site.url)],
  technology: [{ ...technology, name: "Tecnología inventada" }],
  industry: [], opportunities: [], solutions: [],
  capabilityMatrix: capabilityMatrix({}, []), roadmap: { shortTerm: horizon, mediumTerm: horizon, longTerm: horizon },
  validationQuestions: [], stageNotes: [],
}

describe("deterministic report evidence", () => {
  it("removes unknown IDs, downgrades unsupported claims and preserves literal sourced metrics", () => {
    const result = validateReport(report, [site, search], [technology], [])
    expect(result.executiveSummary.sourceIds).toEqual(["S1"])
    expect(result.business.summary.kind).toBe("observed")
    expect(result.business.businessModel.kind).toBe("ai_hypothesis")
    expect(result.business.positioning).toMatchObject({ kind: "ai_hypothesis", sourceIds: [] })
    expect(result.business.market).toMatchObject({ kind: "ai_hypothesis", sourceIds: ["S1"] })
    expect(result.validationQuestions.some(({ question }) => question.includes("Cobertura fuera de Santiago"))).toBe(true)
    expect(result.competitors.map(({ id }) => id)).toEqual(["C1"])
    expect(result.technology).toEqual([technology])
  })

  it("requires the literal internal figure near supporting context", () => {
    expect(isInternalFigureSupported("Tiene 40 empleados", ["Tenemos 400 empleados"])).toBe(false)
    expect(isInternalFigureSupported("Costos de $500.000", ["Los costos fueron $500.000"])).toBe(true)
    expect(isInternalFigureSupported("Costos de $500", ["Los costos fueron $500.000"])).toBe(false)
    expect(isInternalFigureSupported("Tiene tres empleados", ["Hay seis empleados"])).toBe(false)
    expect(isInternalFigureSupported("Tiene tres empleados", ["Hay tres empleados"])).toBe(true)
  })
})

describe("validation questions from unknown claims", () => {
  it("keeps questions as they are and never nests one question inside another", () => {
    expect(asQuestion("¿Qué canales usa el equipo?")).toBe("¿Qué canales usa el equipo?")
    expect(asQuestion("Qué canales usa el equipo?")).toBe("¿Qué canales usa el equipo?")
    expect(asQuestion("Cobertura fuera de Santiago.")).toBe("Por confirmar con el equipo: Cobertura fuera de Santiago.")
  })
})
