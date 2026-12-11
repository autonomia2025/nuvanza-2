import type { CapabilityAssessment, Opportunity, Report, Source } from "./schemas"

export function sourceNumbers(sources: Source[]): Record<string, number> {
  return Object.fromEntries(sources.map(({ id }, index) => [id, index + 1]))
}

export const reportSections = [
  ["resumen", "Resumen"], ["competencia", "Competencia"], ["industria", "Industria"],
  ["oportunidades", "Oportunidades"], ["soluciones", "Soluciones"], ["roadmap", "Roadmap"], ["fuentes", "Fuentes"],
] as const
export type ReportSectionId = (typeof reportSections)[number][0]

export function sectionForAnchor(anchor: string): ReportSectionId {
  if (anchor.startsWith("fuente-")) return "fuentes"
  if (anchor.startsWith("oportunidad-")) return "oportunidades"
  if (anchor === "demostracion" || anchor.startsWith("solucion-")) return "soluciones"
  return reportSections.find(([section]) => section === anchor)?.[0] ?? "resumen"
}

const unknownAssessment: CapabilityAssessment = { status: "unknown", evidence: [] }

export function reportViewModel(report: Report) {
  const numbers = sourceNumbers(report.sources)
  const opportunities = report.opportunities.map((item, index) => ({
    ...item, number: index + 1, anchor: `oportunidad-${index + 1}`,
  }))
  const byOpportunity = new Map(opportunities.map((item) => [item.id, item]))
  const linkedOpportunities = (ids: string[]) => [...new Set(ids)].flatMap((id) => {
    const item = byOpportunity.get(id)
    return item ? [item] : []
  })
  const contextSources = (ids: string[]) => [...new Set(linkedOpportunities(ids).flatMap(opportunitySources))]
    .sort((left, right) => numbers[left] - numbers[right])

  const competitors = report.competitors.map((competitor) => ({
    ...competitor,
    urlSource: report.sources.find((source) => source.url === competitor.url),
    siteRead: report.sources.some((source) => source.origin === "competitor_fetch"
      && host(source.url) === host(competitor.url))
      || Object.values(competitor.capabilities).some(({ status }) => status !== "unknown"),
  }))
  const capabilities = Object.entries(report.capabilityMatrix.rows).map(([id, row]) => ({
    id, label: row.label,
    cells: [row.company, ...competitors.map((competitor) =>
      competitor.siteRead ? row.competitors[competitor.id] ?? unknownAssessment : unknownAssessment)],
  }))

  const scores = opportunities.reduce<Map<string, typeof opportunities>>((map, item) => {
    const point = `${item.effort}-${item.impact}`
    map.set(point, [...(map.get(point) ?? []), item])
    return map
  }, new Map())

  return { numbers, opportunities, linkedOpportunities, contextSources, competitors, capabilities, scores }
}

function host(url: string) {
  return new URL(url).hostname.replace(/^www\./i, "")
}

export function opportunitySources(item: Opportunity) {
  return [...new Set([item.problem, item.hypothesis, ...item.evidence].flatMap(({ sourceIds }) => sourceIds))]
}
