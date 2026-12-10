import { z } from "zod"
import { ClaimSchema, CompetitiveResearchSchema, type BusinessProfile, type Competitor, type NormalizedTarget } from "../schemas"
import type { RobotsCache } from "../safe-fetch"
import { citationKey } from "../sources"
import { normalizeTarget } from "../url-safety"
import { capabilityMatrix, mergeCapabilities, type Capabilities } from "./capabilities"
import { callStage, sourceContext, untrusted, type StageContext } from "./context"
import { fetchEvidence } from "./fetch-site"

const response = z.strictObject({
  candidates: z.array(z.strictObject({
    name: z.string().trim().min(1).max(160),
    citationUrl: z.url({ protocol: /^https?$/ }),
    positioning: ClaimSchema,
  })).max(5),
})

export async function competitive(target: NormalizedTarget, company: BusinessProfile, capabilities: Capabilities, context: StageContext) {
  const { output, citations } = await callStage(context, "competitive", response,
    `Use a single web search to find three to five direct competitors with overlapping offerings and geography. Return fewer if evidence is scarce. Include the exact search-cited URL of each competitor's own website as citationUrl. Exclude marketplaces, directories, unrelated companies and the target itself. Describe only what the annotation supports. For a positioning supported by that annotation use observed and use the marker SEARCH in sourceIds, which the application will replace with its registry ID.
${untrusted("draft", company)}
${sourceContext(context.sources, 300)}`)
  const annotationSources = context.sources.addCitations(citations, 6)
  const seen = new Set([target.registrableDomain, ...context.sources.list().filter(({ origin }) => origin === "site_fetch")
    .map(({ url }) => normalizeTarget(url).registrableDomain)])
  const competitors: Competitor[] = []
  for (const candidate of output.candidates) {
    let source
    try {
      source = annotationSources.get(citationKey(candidate.citationUrl))
    } catch {
      continue
    }
    if (!source) continue
    const domain = normalizeTarget(source.url).registrableDomain
    if (seen.has(domain)) continue
    seen.add(domain)
    competitors.push({
      id: `C${competitors.length + 1}`, name: candidate.name, url: source.url,
      positioning: { ...candidate.positioning, sourceIds: [source.id] }, capabilities: mergeCapabilities([]),
    })
  }

  const robotsCache: RobotsCache = new Map()
  await Promise.all(competitors.slice(0, 3).map(async (competitor, index) => {
    try {
      const home = new URL("/", competitor.url).href
      const { capabilities: found, page } = await fetchEvidence(home, `S${11 + index}`, "competitor_fetch", context, robotsCache)
      // A redirected homepage may belong to a parent company or to an unrelated operator.
      if (normalizeTarget(page.url).registrableDomain === normalizeTarget(competitor.url).registrableDomain) {
        competitor.capabilities = found
      }
    } catch (error) {
      context.log("competitor homepage fetch", error)
    }
  }))
  context.signal.throwIfAborted()
  return CompetitiveResearchSchema.parse({ competitors, capabilityMatrix: capabilityMatrix(capabilities, competitors) })
}
