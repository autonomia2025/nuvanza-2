import { readRun } from "../../../../../lib/xray/api"

export const runtime = "nodejs"

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  return readRun((await context.params).slug, request.headers.get("if-none-match"))
}
