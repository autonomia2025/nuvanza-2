import { planFilename, planModel } from "../../../../../lib/xray/plan/model"
import { renderPlanPdf } from "../../../../../lib/xray/plan/render"
import { fixtureEnabled } from "../../../../../lib/xray/presentation"
import { findVisibleRun, hasUnlockedReport } from "../../../../../lib/xray/run-access"
import { xrayServices } from "../../../../../lib/xray/runtime"

export const runtime = "nodejs"
export const maxDuration = 60

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
}

function failure(status: number) {
  return new Response(null, { status, headers })
}

async function pdf(model: ReturnType<typeof planModel>) {
  const buffer = await renderPlanPdf(model)
  return new Response(new Uint8Array(buffer), { headers: {
    ...headers, "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${planFilename(model.company)}"`,
  } })
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  let log: ReturnType<typeof xrayServices>["log"] | undefined
  try {
    if (slug === "demo") {
      if (!fixtureEnabled(process.env)) return failure(404)
      const { loadReviewFixture } = await import("../../../../../lib/xray/review-fixture")
      const { report, domain, completedAt, createdAt } = loadReviewFixture()
      return await pdf(planModel(report, {
        domain, slug, generatedAt: completedAt ?? createdAt, bookingUrl: process.env.XRAY_BOOKING_URL,
      }))
    }

    const services = xrayServices()
    const { store, config } = services
    log = services.log
    const run = await findVisibleRun(store, slug)
    if (!run) return failure(404)
    if (!hasUnlockedReport(run)) return failure(403)
    if (!(await store.rateHit(`plan_download:${run.id}`, 3_600, 10))) return failure(429)

    const response = await pdf(planModel(run.report, {
      domain: run.domain, slug, generatedAt: run.completedAt ?? run.createdAt, bookingUrl: config.XRAY_BOOKING_URL,
    }))
    try {
      if (await store.rateHit(`event:${run.id}:plan_downloaded`, 3_600, 1)) await store.addEvent(run.id, "plan_downloaded")
    } catch {
      log("plan download", new Error("Plan download event could not be saved."))
    }
    return response
  } catch (error) {
    log?.("plan download", error instanceof Error ? error : new Error("Plan PDF could not be generated."))
    return failure(503)
  }
}
