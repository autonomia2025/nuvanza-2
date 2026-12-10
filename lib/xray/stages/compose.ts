import { z } from "zod"
import { ClaimSchema, type Claim, type Opportunity, type Report, type ResearchStage, type TechSignal } from "../schemas"
import type { Answer, StoredSource } from "../store"
import { validateReport } from "../validate-report"
import { callStage, sourceContext, untrusted, type StageContext } from "./context"
import { topOpportunities } from "./opportunities"
import type { ReviewDraft } from "./quality"

export const ExecutiveSummarySchema = ClaimSchema.refine(({ text }) => text.split(/\s+/u).length <= 120, {
  path: ["text"], message: "Limit the summary to 120 words.",
})

export async function compose(draft: ReviewDraft, context: StageContext) {
  const { output } = await callStage(context, "compose", z.strictObject({ executiveSummary: ExecutiveSummarySchema }),
    `Write a brief executive summary, at most 120 words, tying the company's offer to its strongest evidence-backed opportunity. Make proposals conditional, cite registry IDs, and avoid non-public figures. Output a single Claim; when combining evidence and a proposal use ai_hypothesis with a clear rationale.
${untrusted("draft", {
    identity: draft.business.name, offer: draft.business.summary, top: topOpportunities(draft.opportunities).map(({ title, problem, hypothesis }) =>
      ({ title, problem, hypothesis })),
  })}
${sourceContext(context.sources, 180)}`)
  return output.executiveSummary
}

export function summaryFallback(offer: Claim, opportunities: Opportunity[]): Claim {
  const top = topOpportunities(opportunities)[0]
  return ExecutiveSummarySchema.parse({
    text: `Prioridad por validar: ${top.title}. ${offer.kind === "observed" ? offer.text : top.hypothesis.text}`
      .split(/\s+/u).slice(0, 120).join(" ").slice(0, 2_000),
    kind: "ai_hypothesis", sourceIds: [...new Set([...offer.sourceIds, ...top.problem.sourceIds, ...top.hypothesis.sourceIds])].slice(0, 30),
    rationale: "La prioridad se basa en el impacto y el esfuerzo estimados para el proceso descrito.",
  })
}

export function assembleReport(draft: ReviewDraft, executiveSummary: Claim, stages: ResearchStage[],
  sources: StoredSource[], technology: TechSignal[], answers: Answer[]): Report {
  const stageNotes = stages.filter(({ status }) => status === "failed" || status === "skipped" || status === "skipped_budget")
    .map((stage) => ({
      stage: stage.name, status: stage.status,
      detail: stage.error === "budget" || stage.status === "skipped_budget"
        ? "Etapa omitida por el límite de presupuesto." : "La etapa no pudo completarse.",
    }))
  return validateReport({ ...draft, executiveSummary, stageNotes }, sources, technology, answers)
}
