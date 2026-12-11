import { saveCapacityLead } from "../../../../../../lib/xray/api"

export const runtime = "nodejs"

export function POST(request: Request) {
  return saveCapacityLead(request)
}
