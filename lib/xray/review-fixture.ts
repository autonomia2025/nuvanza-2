import fixture from "./fixtures/real-run-nuvanza.json"
import { liveFindings } from "./live-findings"
import { reportCounts, type Scene } from "./presentation"
import { prototypeFallback } from "./prototype-templates"
import { ReportSchema, StageNameSchema, type StageName } from "./schemas"
import type { Stage } from "./store"

export function loadReviewFixture() {
  const report = ReportSchema.parse(fixture)
  const site = report.sources.filter(({ origin }) => origin === "site_fetch")
  const dates = report.sources.map(({ retrievedAt }) => retrievedAt).sort()
  return { report, site, domain: new URL(site[0].url).hostname.replace(/^www\./, ""),
    createdAt: dates[0], completedAt: dates.at(-1) }
}

// The report records its sources but has no execution log. These checkpoints reconstruct the pipeline for review.
const checkpoints: StageName[][] = [
  [], ["validate"], ["fetch_site"], ["business"], ["technology"], ["competitive"],
  ["industry"], ["opportunities"], ["solutions"], ["quality"], ["compose"],
]

export const frameForScene: Record<Scene, number> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 10 }

export function replayFrames(now: number) {
  const { report, site, domain, createdAt, completedAt } = loadReviewFixture()
  const outputs: Partial<Record<StageName, unknown>> = {
    competitive: { competitors: report.competitors, capabilityMatrix: report.capabilityMatrix },
    industry: report.industry,
    opportunities: { items: report.opportunities, answers: [] },
    solutions: { solutions: report.solutions, roadmap: report.roadmap, prototype: prototypeFallback(report.business, report.opportunities) },
  }
  const start = new Date(now).toISOString()
  return checkpoints.map((_, index) => {
    const done = checkpoints.slice(0, index + 1).flat()
    const running = checkpoints[index + 1] ?? []
    const stages: Stage[] = StageNameSchema.options.map((name) => ({
      name, status: done.includes(name) ? "done" : running.includes(name) ? "running" : "pending",
      output: done.includes(name) ? outputs[name] : undefined, costUsd: 0, searches: 0, attempts: 0, tools: [],
    }))
    const live = liveFindings(stages, report.sources)
    const sourceIds = new Set(live.industry.flatMap(({ sourceIds }) => sourceIds))
    const sources = report.sources.filter(({ id, url }) => sourceIds.has(id) ||
      live.competitors.some((competitor) => competitor.url === url))
    const completed = index === frameForScene[8]
    return {
      status: completed ? "completed" as const : "running" as const, domain, unlocked: true, answersReceived: false,
      createdAt: completed ? createdAt : start, completedAt: completed ? completedAt : undefined,
      sourceCount: completed ? report.sources.length : sources.length + (index >= frameForScene[1] ? site.length : 0),
      stages: stages.map(({ name, status }) => ({ name, status })),
      firstFindings: index >= frameForScene[1] ? { business: index >= frameForScene[2] ? report.business : null,
        technology: index >= frameForScene[3] ? report.technology : [], sources: site } : null,
      live, liveSources: sources, questions: index >= frameForScene[2] ? report.business.questions : [],
      counts: completed ? reportCounts(report) : undefined,
    }
  })
}
