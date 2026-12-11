import { z } from "zod"
import { OpportunitySchema, type Opportunity, type BusinessProfile, type CompetitiveResearch, type IndustryFinding, type TechSignal } from "../schemas"
import type { Answer } from "../store"
import type { Capabilities } from "./capabilities"
import { callStage, sourceContext, untrusted, type StageContext } from "./context"

export const OpportunitiesSchema = z.array(OpportunitySchema).min(4).max(6).refine(
  (items) => new Set(items.map(({ id }) => id)).size === items.length && items.every(({ id }) => /^[a-z0-9][a-z0-9_-]{0,47}$/.test(id)),
  "Use unique lowercase IDs of up to 48 characters.",
)

export function topOpportunities(items: Opportunity[]) {
  return [...items].sort((a, b) => b.impact - a.impact || a.effort - b.effort).slice(0, 3)
}

export async function opportunities(input: {
  business: BusinessProfile
  competitive?: CompetitiveResearch
  industry: IndustryFinding[]
  technology: TechSignal[]
  capabilities: Capabilities
  answers: Answer[]
}, context: StageContext) {
  const { business, competitive, industry, technology, capabilities, answers } = input
  const evidence = {
    business, competitors: competitive?.competitors.map(({ id, name, positioning, capabilities: signals }) =>
      ({ id, name, positioning, capabilities: Object.fromEntries(Object.entries(signals).map(([key, item]) => [key, item.status])) })),
    industry, technology, companyCapabilities: Object.fromEntries(Object.entries(capabilities).map(([key, item]) =>
      [key, { status: item.status, sourceIds: item.evidence.flatMap((claim) => claim.sourceIds) }])),
  }
  const { output } = await callStage(context, "opportunities", z.strictObject({ opportunities: OpportunitiesSchema }),
    `Provide four to six company-specific opportunities, with unique lowercase stable IDs (e.g. o1), impact and effort from 1 to 5, and relevant archetypes. Each problem, hypothesis and evidence entry is a Claim. State the concrete operational bottleneck and what process would change. Missing public capability is never evidence of a missing internal system. Treat quoted answer text as user_provided only when it is copied verbatim. Internal problems are rarely observable from public sources: state each problem as ai_hypothesis whose rationale names the concrete public evidence it is inferred from (cite those source IDs). Use observed only for facts visible in a source, and unknown only when there is no evidence basis at all.
Evidence:
${untrusted("draft", evidence)}
User answers:
${untrusted("user_context", answers)}
Registry:
${sourceContext(context.sources, 450)}`)
  return output.opportunities
}
