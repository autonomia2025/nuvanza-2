import { describe, expect, it } from "vitest"
import fixture from "./fixtures/real-run-nuvanza.json"
import { reportViewModel, sectionForAnchor } from "./report-model"
import { ReportSchema } from "./schemas"

const report = ReportSchema.parse(fixture)

describe("report view model", () => {
  it("numbers citations in source order and groups opportunities that share a plotted position", () => {
    const model = reportViewModel(report)
    expect(model.numbers.S1).toBe(1)
    expect(model.numbers.S6).toBe(2)
    expect(model.scores.get("3-4")?.map(({ number }) => number)).toEqual([1, 4])
    expect(model.opportunities[0].anchor).toBe("oportunidad-1")
    expect(sectionForAnchor("fuente-2")).toBe("fuentes")
    expect(sectionForAnchor("oportunidad-1")).toBe("oportunidades")
    expect(sectionForAnchor("demostracion")).toBe("soluciones")
  })

  it("keeps competitors without a readable site unknown even when external citations exist", () => {
    const model = reportViewModel(report)
    expect(model.competitors[0]).toMatchObject({ siteRead: false, urlSource: { id: "S6" } })
    expect(model.capabilities.find(({ id }) => id === "whatsapp")?.cells.map(({ status }) => status))
      .toEqual(["not_observed", ...report.competitors.map(() => "unknown")])
  })

  it("deduplicates contextual sources and omits missing opportunity references", () => {
    const model = reportViewModel(report)
    const id = report.opportunities[0].id
    expect(model.linkedOpportunities([id, "absent", id]).map((item) => item.id)).toEqual([id])
    expect(model.contextSources([id, id, "absent"])).toEqual(model.contextSources([id]))
    expect(model.contextSources(["absent"])).toEqual([])
  })
})
