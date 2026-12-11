import { describe, expect, it } from "vitest"
import { SITE_URL } from "../../site"
import { loadReviewFixture } from "../review-fixture"
import { ArchetypeSchema, type Opportunity } from "../schemas"
import { archetypeCopy, indicatorNames } from "./copy"
import { planFilename, planModel } from "./model"

const { report, domain, createdAt } = loadReviewFixture()
const options = { domain, generatedAt: createdAt, slug: "demo", bookingUrl: "https://example.com/agenda" }
const example = report.opportunities[0]
const opportunities = (...items: Partial<Opportunity>[]) => items.map((item, i) => ({ ...example, id: `test-${i}`, ...item }))

describe("planModel", () => {
  it("ordena por impacto, esfuerzo y orden original y selecciona la propuesta vinculada", () => {
    const ranked = opportunities({ impact: 4, effort: 1 }, { impact: 5, effort: 2 }, { impact: 5, effort: 1 }, { impact: 5, effort: 1 })
    const [first, second] = report.solutions
    const chosen = { ...second, opportunityIds: [ranked[2].id],
      flow: Array.from({ length: 7 }, () => second.flow[0]), integrations: Array.from({ length: 6 }, () => first.integrations[0]) }
    const model = planModel({ ...report, opportunities: ranked, solutions: [first, chosen] }, options)
    expect(model.company).toBe(report.business.name.text)
    expect(model.industry).toBe(report.business.market.text)
    expect(model.opportunities.map(({ id }) => id)).toEqual(["test-2", "test-3", "test-1"])
    expect(model.firstInitiative).toMatchObject({ id: chosen.id, title: chosen.title })
    expect(model.firstInitiative?.flow).toHaveLength(Math.min(5, chosen.flow.length))
    expect(model.firstInitiative?.integrations).toHaveLength(Math.min(4, chosen.integrations.length))
    expect(JSON.stringify(model)).not.toMatch(/\[[SQ]\d+\]/u)
    expect(model.competitors).toEqual(report.competitors.map(({ name }) => name))
    expect(model.bookingUrl).toBe(options.bookingUrl)
    expect(model.reportUrl).toBe(`${SITE_URL}/xray/r/demo`)
  })

  it("mantiene una oportunidad, recorta sus textos con elipsis y usa la primera solución disponible", () => {
    const long = "Un texto demasiado largo para una tarjeta. ".repeat(18).trim()
    const [item] = opportunities({ title: "Á".repeat(160), problem: { ...example.problem, text: long },
      hypothesis: { ...example.hypothesis, text: long } })
    const model = planModel({ ...report, opportunities: [item] }, options)
    expect(model.opportunities).toHaveLength(1)
    expect(model.opportunities[0].title).toMatch(/^Á{104}…$/u)
    for (const key of ["problem", "hypothesis"] as const) {
      expect(model.opportunities[0][key]).toMatch(/[.…]$/u)
      expect(model.opportunities[0][key].length).toBeLessThanOrEqual(360)
      expect(long.startsWith(model.opportunities[0][key].slice(0, -1))).toBe(true)
    }
    expect(model.firstInitiative?.id).toBe(report.solutions[0].id)
  })

  it("no inventa datos cuando faltan oportunidades, competidores o soluciones", () => {
    const empty = { ...report, opportunities: [], solutions: [], competitors: [],
      business: { ...report.business, name: { ...report.business.name, text: "  " } } }
    const model = planModel(empty, { ...options, companyName: "Nombre introducido", bookingUrl: "javascript:alert(1)" })
    expect(model).toMatchObject({ company: domain, opportunities: [], firstInitiative: null, competitors: [], indicators: [], sectorExamples: [] })
    expect(model.bookingUrl).toBeUndefined()
    expect(planFilename("  Árbol & Logística del Sur S.A.  ")).toBe("30-dias-arbol-logistica-del-sur-s-a.pdf")
  })

  it("cuenta arquetipos, resuelve empates por orden y usa solo indicadores del fundador", () => {
    const ranked = opportunities(
      { archetypes: ["automation", "commercial_management"], impact: 5 },
      { archetypes: ["ai_agents", "commercial_management"], impact: 4 },
      { archetypes: ["automation"], impact: 3 },
    )
    expect(planModel({ ...report, opportunities: ranked }, options).indicators).toEqual(archetypeCopy.automation.indicators)
    ranked[2].archetypes = ["commercial_management"]
    expect(planModel({ ...report, opportunities: ranked }, options).sectorExamples).toEqual(archetypeCopy.commercial_management.examples)
    for (const archetype of ArchetypeSchema.options) {
      const model = planModel({ ...report, opportunities: opportunities({ archetypes: [archetype] }) }, options)
      expect(model.sectorExamples).toHaveLength(2)
      expect(model.indicators.length).toBeGreaterThanOrEqual(3)
      expect(model.indicators.length).toBeLessThanOrEqual(4)
      expect(new Set(model.indicators).size).toBe(model.indicators.length)
      expect(indicatorNames).toEqual(expect.arrayContaining(model.indicators))
    }
  })
})
