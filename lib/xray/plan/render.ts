import { renderToBuffer } from "@react-pdf/renderer"
import { PlanDocument } from "./document"
import type { PlanModel } from "./model"

export async function renderPlanPdf(model: PlanModel): Promise<Buffer> {
  return renderToBuffer(PlanDocument({ model }))
}
