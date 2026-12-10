import { saveEvent } from "../../../../lib/xray/api"

export const runtime = "nodejs"

export function POST(request: Request) {
  return saveEvent(request)
}
