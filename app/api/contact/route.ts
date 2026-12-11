import { saveContactRequest } from "../../../lib/xray/api"

export const runtime = "nodejs"

export function POST(request: Request) {
  return saveContactRequest(request)
}
