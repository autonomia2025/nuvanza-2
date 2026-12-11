import { readOutput } from "./pipeline"
import type { Stage, StoredSource } from "./store"

/**
 * Findings shown while a run is still in progress, one stage at a time.
 * Each list applies the same evidence rules as the final report validator, so the live view never shows
 * a competitor without a search citation, a trend without an external source, or an unvalidated opportunity.
 * They remain preliminary: the quality review can still refine them before the report is composed.
 */
export function liveFindings(stages: Stage[], sources: StoredSource[]) {
  const known = new Map(sources.map((source) => [source.id, source]))
  const searchUrls = new Set(sources.filter(({ origin }) => origin === "web_search").map(({ url }) => url))

  const competitors = (readOutput(stages, "competitive")?.competitors ?? [])
    .filter(({ url }) => searchUrls.has(url))
    .slice(0, 5)
    .map(({ id, name, url }) => ({ id, name, url }))

  const industry = (readOutput(stages, "industry") ?? [])
    .flatMap(({ id, type, claim }) => {
      const sourceIds = claim.sourceIds.filter((sourceId) => known.has(sourceId))
      const external = sourceIds.some((sourceId) => known.get(sourceId)?.origin !== "site_fetch")
      return claim.kind === "documented_trend" && external ? [{ id, type, text: claim.text, sourceIds }] : []
    })
    .slice(0, 3)

  // The opportunities checkpoint is already validated against the evidence before it is stored.
  const opportunities = (readOutput(stages, "opportunities")?.items ?? [])
    .slice(0, 6)
    .map(({ id, title, impact, effort, archetypes }) => ({ id, title, impact, effort, archetypes }))

  const opportunityIds = new Set(opportunities.map(({ id }) => id))
  const solutions = (readOutput(stages, "solutions")?.solutions ?? [])
    .slice(0, 4)
    .map(({ id, title, archetype, flow, opportunityIds: ids }) => ({
      id, title, archetype, opportunityIds: ids.filter((opportunityId) => opportunityIds.has(opportunityId)),
      previewSteps: flow.slice(0, 3).map(({ title }) => title),
    }))

  return { competitors, industry, opportunities, solutions }
}

export type LiveFindings = ReturnType<typeof liveFindings>
