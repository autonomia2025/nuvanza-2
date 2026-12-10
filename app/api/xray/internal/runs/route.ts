import { startRun } from "../../../../../lib/xray/api"

export const runtime = "nodejs"
export const maxDuration = 300

export function POST(request: Request) {
  return startRun(request, true)
}
