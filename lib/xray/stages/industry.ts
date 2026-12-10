import { z } from "zod"
import { ClaimSchema, IndustryFindingSchema, type BusinessProfile, type IndustryFinding } from "../schemas"
import { citationKey } from "../sources"
import { callStage, sourceContext, untrusted, type StageContext } from "./context"

const schema = z.strictObject({
  findings: z.array(z.strictObject({
    type: z.enum(["trend", "case", "automation"]),
    region: z.string().trim().min(1).max(160),
    organization: z.string().trim().max(160).optional(),
    claim: ClaimSchema,
    citationUrls: z.array(z.url({ protocol: /^https?$/ })).max(5),
  })).max(12),
})

export async function industry(company: BusinessProfile, context: StageContext) {
  const { output, citations } = await callStage(context, "industry", schema,
    `Use one search to find documented AI trends, international case studies with named organizations, and documented automations in this company's sector. Use kind documented_trend and the marker SEARCH in sourceIds for the app to replace. Cite the exact annotated URLs in citationUrls. In a case, include the organization's name both in organization and in the claim text. Omit findings without evidence.
${untrusted("draft", company)}
${sourceContext(context.sources, 300)}`)
  const sources = context.sources.addCitations(citations, 14)
  const findings: IndustryFinding[] = []
  const seen = new Set<string>()
  for (const finding of output.findings) {
    const text = finding.claim.text.toLocaleLowerCase("es")
    if (finding.claim.kind !== "documented_trend" || seen.has(text) ||
        (finding.type === "case" && (!finding.organization || !text.includes(finding.organization.toLocaleLowerCase("es"))))) continue
    const ids = [...new Set(finding.citationUrls.flatMap((url) => {
      try {
        const source = sources.get(citationKey(url))
        return source ? [source.id] : []
      } catch {
        return []
      }
    }))]
    if (!ids.length) continue
    findings.push(IndustryFindingSchema.parse({
      id: `I${findings.length + 1}`, type: finding.type, region: finding.region,
      claim: { ...finding.claim, sourceIds: ids }, sourceIds: ids,
    }))
    seen.add(text)
  }
  return findings
}
