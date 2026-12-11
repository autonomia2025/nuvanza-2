import { readPlanDelivery, saveLead } from "../../../../../../lib/xray/api"

export const runtime = "nodejs"
export const maxDuration = 60

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  return saveLead(request, (await context.params).slug)
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  return readPlanDelivery(request, (await context.params).slug)
}
