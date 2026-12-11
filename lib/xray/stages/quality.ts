import { QualityReviewSchema, type Report } from "../schemas"
import { claimPaths } from "../validate-report"
import { callStage, sourceContext, untrusted, type StageContext } from "./context"

export type ReviewDraft = Omit<Report, "executiveSummary" | "sources" | "stageNotes">

export async function quality(draft: ReviewDraft, context: StageContext) {
  const claims = claimPaths({
    business: draft.business, competitors: draft.competitors.map(({ positioning }) => ({ positioning })),
    industry: draft.industry, opportunities: draft.opportunities,
  })
  const { output } = await callStage(context, "quality", QualityReviewSchema,
    `Review the cited claims for traceability, accurate epistemic status, company specificity and unsupported internal figures. Return only the necessary downgrades and evidence corrections: at most 15, most important first, and at most 8 validation questions. Keep each replacement short. Use exact claimPath values from the list. In replacements preserve the original claim text and use ai_hypothesis or unknown when evidence is insufficient. Add targeted validation questions. Do not add sources, facts or technology.
${untrusted("draft", claims)}
${sourceContext(context.sources, 750)}`)
  return output
}
