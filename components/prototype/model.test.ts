import { describe, expect, it } from "vitest"
import fixture from "../../lib/xray/fixtures/real-run-nuvanza.json"
import { PrototypeConfigSchema, ReportSchema } from "../../lib/xray/schemas"
import { resolvePrototype, scenarioOpportunityIds } from "./model"

const report = ReportSchema.parse(fixture)

describe("prototype renderer configuration", () => {
  it("uses a validated configuration with explicit opportunity links", () => {
    const fallback = resolvePrototype(undefined, report.business, report.opportunities)!
    expect(fallback.company.name).toBe("Nuvanza")
    expect(fallback.terminology.servicio).toContain("Asistente de IA")
    expect(fallback.scenarios[0].steps.length).toBeGreaterThan(1)
    expect(scenarioOpportunityIds(fallback, fallback.scenarios[0])).toEqual([report.opportunities[0].id])
    const custom = { ...fallback, company: { name: "Configuración válida", accent: "teal" } }
    expect(resolvePrototype(custom, report.business, report.opportunities)).toEqual(custom)
  })

  it("replaces unsafe strings, unsimulated data and mismatched report references with templates", () => {
    const fallback = resolvePrototype(undefined, report.business, report.opportunities)!
    for (const company of [{ name: "<script>demo</script>", accent: "signal" }, { ...fallback.company, accent: "#123456" }]) {
      expect(resolvePrototype({ ...fallback, company }, report.business, report.opportunities)).toEqual(fallback)
    }
    const [module, ...rest] = fallback.modules
    if (module.type !== "pipeline") throw new Error("Expected the fixture's commercial template.")
    const corrupted = { ...module, deals: [{ ...module.deals[0], simulated: false }] }
    expect(resolvePrototype({ ...fallback, modules: [corrupted, ...rest] }, report.business, report.opportunities)).toEqual(fallback)
    const unrelated = { ...fallback, opportunityIds: ["other"], scenarios: fallback.scenarios.map((scenario) => ({ ...scenario, opportunityIds: ["other"] })) }
    expect(PrototypeConfigSchema.safeParse(unrelated).success).toBe(true)
    expect(resolvePrototype(unrelated, report.business, report.opportunities)).toEqual(fallback)
  })

  it("supports saved configurations without scenario-level associations", () => {
    const config = resolvePrototype(undefined, report.business, report.opportunities)!
    const { opportunityIds: _ids, ...legacy } = config.scenarios[0]
    expect(scenarioOpportunityIds(config, legacy)).toEqual(config.opportunityIds)
    expect(resolvePrototype(undefined, report.business, [])).toBeUndefined()
  })
})
