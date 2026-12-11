import { SITE_URL } from "../../site"
import { resolveBookingUrl } from "../presentation"
import type { Archetype, Report } from "../schemas"
import { archetypeCopy } from "./copy"

type PlanOptions = {
  companyName?: string
  domain: string
  slug: string
  generatedAt: string | Date
  bookingUrl?: string
}

// Model text can carry internal markers such as "[S1]" that only make sense inside the web report.
function clean(text: string) {
  return text.replace(/\s*\[(?:S|Q)\d+\]/gu, "").replace(/\s{2,}/gu, " ").trim()
}

// Prefer ending on a full sentence; fall back to the last whole word.
function excerpt(text: string, max: number) {
  const characters = Array.from(clean(text))
  if (characters.length <= max) return characters.join("")
  const cut = characters.slice(0, max - 1).join("")
  const sentence = cut.match(/^[\s\S]*[.!?](?=\s)/u)?.[0]
  if (sentence && sentence.length >= cut.length * .55) return sentence
  const completeWords = cut.replace(/\s+\S*$/u, "")
  return `${completeWords.length >= cut.length * .75 ? completeWords : cut}…`
}

function dominantArchetype(items: Report["opportunities"]) {
  const counts = new Map<Archetype, number>()
  for (const { archetypes } of items) {
    for (const archetype of new Set(archetypes)) counts.set(archetype, (counts.get(archetype) ?? 0) + 1)
  }
  let winner: Archetype | undefined
  let most = 0
  for (const [archetype, count] of counts) {
    if (count > most) {
      winner = archetype
      most = count
    }
  }
  return winner && archetypeCopy[winner]
}

export function planModel(report: Report, { domain, slug, generatedAt, bookingUrl }: PlanOptions) {
  const ranked = [...report.opportunities].sort((a, b) => b.impact - a.impact || a.effort - b.effort).slice(0, 3)
  const first = report.solutions.find(({ opportunityIds }) => opportunityIds.includes(ranked[0]?.id)) ?? report.solutions[0]
  const archetype = dominantArchetype(ranked)

  return {
    company: report.business.name.text.trim() || domain,
    industry: report.business.market?.text.trim() ? excerpt(report.business.market.text.trim(), 300) : undefined,
    opportunities: ranked.map(({ id, title, problem, hypothesis }) => ({
      id, title: excerpt(title, 105), problem: excerpt(problem.text, 260), hypothesis: excerpt(hypothesis.text, 360),
    })),
    firstInitiative: first ? {
      id: first.id, title: excerpt(first.title, 120),
      flow: first.flow.slice(0, 5).map(({ title, description }) => ({ title: excerpt(title, 90), description: excerpt(description, 320) })),
      integrations: first.integrations.slice(0, 4).map(({ name, purpose }) => ({ name: excerpt(name, 60), purpose: excerpt(purpose, 200) })),
    } : null,
    sectorExamples: archetype?.examples.slice() ?? [],
    indicators: [...new Set(archetype?.indicators ?? [])].slice(0, 5),
    competitors: report.competitors.slice(0, 5).map(({ name }) => name),
    generatedAt: new Date(generatedAt).toISOString(),
    bookingUrl: resolveBookingUrl(bookingUrl),
    reportUrl: `${SITE_URL}/xray/r/${encodeURIComponent(slug)}`,
  }
}

export type PlanModel = ReturnType<typeof planModel>

export const planBookingUrl = (model: PlanModel) => model.bookingUrl ?? "https://www.nuvanza.cl/#contacto"

export function planFilename(company: string) {
  const slug = company.normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "").slice(0, 80).replace(/-$/u, "")
  return `30-dias-${slug || "nuvanza-xray"}.pdf`
}
