import { describe, expect, it } from "vitest"
import fixture from "./fixtures/real-run-nuvanza.json"
import { liveFindings } from "./live-findings"
import { ReportSchema } from "./schemas"
import { fallbackSolutions } from "./stages/solutions"
import type { Stage, StoredSource } from "./store"

const report = ReportSchema.parse(fixture)
const sources = report.sources as StoredSource[]

function stage(name: Stage["name"], output: unknown, status: Stage["status"] = "done"): Stage {
  return { name, status, output, searches: 0 } as Stage
}

describe("live findings during a run", () => {
  it("shows nothing before the research stages finish", () => {
    const live = liveFindings([stage("competitive", undefined, "running")], sources)
    expect(live).toEqual({ competitors: [], industry: [], opportunities: [], solutions: [] })
  })

  it("reveals each stage's findings with the report's evidence rules", () => {
    const solutions = fallbackSolutions(report.business, report.opportunities)
    const live = liveFindings([
      stage("competitive", { competitors: report.competitors, capabilityMatrix: report.capabilityMatrix }),
      stage("industry", report.industry),
      stage("opportunities", { items: report.opportunities, answers: [] }),
      stage("solutions", solutions),
    ], sources)
    expect(live.competitors.map(({ name }) => name)).toEqual(report.competitors.map(({ name }) => name))
    expect(live.competitors[0]).toEqual({ id: report.competitors[0].id, name: report.competitors[0].name, url: report.competitors[0].url })
    expect(live.industry.length).toBe(3)
    expect(live.industry.every(({ sourceIds }) => sourceIds.length > 0)).toBe(true)
    expect(live.opportunities.map(({ title }) => title)).toEqual(report.opportunities.map(({ title }) => title))
    expect(live.solutions.length).toBeGreaterThan(0)
    expect(live.solutions.every(({ opportunityIds }) => opportunityIds.length > 0)).toBe(true)
  })

  it("hides competitors without a search citation and trends without an external source", () => {
    const uncited = { ...report.competitors[0], url: "https://no-citado.example/" }
    const siteOnly = sources.find(({ origin }) => origin === "site_fetch")!.id
    const trend = { ...report.industry[0], claim: { ...report.industry[0].claim, sourceIds: [siteOnly] } }
    const live = liveFindings([
      stage("competitive", { competitors: [uncited], capabilityMatrix: report.capabilityMatrix }),
      stage("industry", [trend]),
    ], sources)
    expect(live.competitors).toEqual([])
    expect(live.industry).toEqual([])
  })
})
