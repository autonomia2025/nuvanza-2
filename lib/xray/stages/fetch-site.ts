import { z } from "zod"
import { extractPage } from "../extract-page"
import type { RobotsCache } from "../safe-fetch"
import { CapabilityAssessmentSchema, SitePageSchema, TechSignalSchema, type NormalizedTarget } from "../schemas"
import { publicUrl } from "../sources"
import { normalizeTarget } from "../url-safety"
import { detectCapabilities, mergeCapabilities } from "./capabilities"
import type { StageContext } from "./context"
import { detectTechnology } from "./technology"

export const FetchedPageSchema = z.strictObject({
  page: SitePageSchema,
  sourceId: z.string(),
  capabilities: z.record(z.string(), CapabilityAssessmentSchema),
  technology: z.array(TechSignalSchema),
})
export const FetchSiteSchema = z.strictObject({
  pages: z.array(FetchedPageSchema).min(1).max(5),
  capabilities: z.record(z.string(), CapabilityAssessmentSchema),
})
export type SiteResearch = z.infer<typeof FetchSiteSchema>

const priorities = [
  /\b(?:nosotros|quienes somos|acerca|about|empresa)\b/,
  /\b(?:servicios?|productos?|solutions?|services?|products?)\b/,
  /\b(?:contacto|contact|contactanos)\b/,
  /\b(?:clientes?|casos?|cases?|portfolio|testimonios?)\b/,
  /\b(?:precios?|pricing|tarifas?|planes|plans)\b/,
]

function classify(text: string) {
  const normalized = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-_/]/g, " ")
  return priorities.findIndex((pattern) => pattern.test(normalized))
}

export async function fetchEvidence(input: string, id: string, origin: "site_fetch" | "competitor_fetch", context: StageContext, robotsCache: RobotsCache) {
  const result = await context.fetch(input, { signal: context.signal, robotsCache })
  if (result.status < 200 || result.status >= 300 || !result.html) throw new Error(`Website HTTP ${result.status}.`)
  if (context.redact(result.finalUrl) !== result.finalUrl) throw new Error("Website redirect contains secret material.")
  const url = publicUrl(result.finalUrl)
  // Keep credentials out of prompts and checkpoints while detecting signatures in the response.
  const html = context.redact(result.html)
  const extracted = extractPage(html, url)
  const page = SitePageSchema.parse({
    ...extracted,
    links: extracted.links.map((link) => ({ ...link, url: publicUrl(link.url, true) })),
    headers: Object.fromEntries(Object.entries(result.headers).map(([key, value]) => [key, context.redact(value)])),
  })
  const data = FetchedPageSchema.parse({
    page, sourceId: id,
    capabilities: detectCapabilities(page, html, id),
    technology: detectTechnology(page, result.html, id),
  })
  context.sources.add({ id, url, title: page.title.slice(0, 160) || new URL(url).hostname, origin,
    excerpt: page.text, retrievedAt: new Date().toISOString() })
  return data
}

export async function fetchSite(target: NormalizedTarget, context: StageContext) {
  const robotsCache: RobotsCache = new Map()
  const homeUrl = new URL("/", target.url).href
  const home = await fetchEvidence(homeUrl, "S1", "site_fetch", context, robotsCache)
  const homeDomain = normalizeTarget(home.page.url).registrableDomain
  const chosen = new Map<number, string>()
  for (const link of home.page.links) {
    if (link.url === home.page.url || normalizeTarget(link.url).registrableDomain !== homeDomain) continue
    const group = classify(`${new URL(link.url).pathname} ${link.text}`)
    if (group >= 0 && !chosen.has(group)) chosen.set(group, link.url)
  }
  const urls = [...new Set([...chosen].sort(([a], [b]) => a - b).map(([, url]) => url))]
    .slice(0, context.config.XRAY_MAX_FETCH_PAGES - 1)
  const results = await Promise.allSettled(urls.map((url, index) =>
    fetchEvidence(url, `S${index + 2}`, "site_fetch", context, robotsCache)))
  const pages = [home]
  for (const result of results) {
    if (result.status === "fulfilled") pages.push(result.value)
    else context.log("internal page fetch", result.reason)
  }
  context.signal.throwIfAborted()
  return FetchSiteSchema.parse({ pages, capabilities: mergeCapabilities(pages.map((page) => page.capabilities)) })
}
