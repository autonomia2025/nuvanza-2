import { saveLead } from "../../../../../../lib/xray/api"

export const runtime = "nodejs"

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  return saveLead(request, (await context.params).slug)
}
