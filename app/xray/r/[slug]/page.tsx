import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { resolvePrototype } from "../../../../components/prototype/model"
import { LiquidSculpture } from "../../../../components/xray-visual/liquid-sculpture"
import { emailOfferVisible, fixtureEnabled, reportCounts, resolveBookingUrl, secondsBetween } from "../../../../lib/xray/presentation"
import { sourceNumbers } from "../../../../lib/xray/report-model"
import { findVisibleRun, hasUnlockedReport } from "../../../../lib/xray/run-access"
import { xrayServices } from "../../../../lib/xray/runtime"
import { type Opportunity, type PrototypeConfig } from "../../../../lib/xray/schemas"
import { ResearchCounts, XrayClose } from "../../_components/xray-close"
import { reportSectionsContent } from "../../_components/report-sections"
import { ReportShell, ShareButton } from "../../_components/report-shell"
import { Evidence, Masthead } from "../../_components/shared"
import styles from "../../_components/report.module.css"
import base from "../../xray.module.css"

export const metadata: Metadata = {
  title: "Informe · Nuvanza X-Ray",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

async function loadReport(slug: string) {
  if (slug === "demo") {
    if (!fixtureEnabled(process.env)) notFound()
    const { loadReviewFixture } = await import("../../../../lib/xray/review-fixture")
    return { ...loadReviewFixture(), prototype: undefined as PrototypeConfig | undefined,
      bookingUrl: resolveBookingUrl(process.env.XRAY_BOOKING_URL), demo: true }
  }
  const { store, config } = xrayServices()
  const run = await findVisibleRun(store, slug)
  if (!run) notFound()
  if (!hasUnlockedReport(run)) redirect(`/xray?run=${encodeURIComponent(slug)}`)
  return { report: run.report, prototype: run.prototype, domain: run.domain,
    createdAt: run.createdAt, completedAt: run.completedAt, bookingUrl: resolveBookingUrl(config.XRAY_BOOKING_URL), demo: false }
}

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { report, prototype, domain, createdAt, completedAt, bookingUrl, demo } = await loadReport(slug)
  const date = completedAt ?? createdAt
  const emailOffer = emailOfferVisible(process.env.XRAY_EMAIL_DELIVERY, demo)
  const preferred = new Map<string, Opportunity>()
  for (const solution of report.solutions) {
    for (const id of solution.opportunityIds) {
      const opportunity = report.opportunities.find((item) => item.id === id)
      if (opportunity && !preferred.has(id)) preferred.set(id, { ...opportunity, archetypes: [solution.archetype, ...opportunity.archetypes.filter((item) => item !== solution.archetype)] })
    }
  }
  for (const opportunity of report.opportunities) {
    if (!preferred.has(opportunity.id)) preferred.set(opportunity.id, opportunity)
  }
  const config = resolvePrototype(prototype, report.business, [...preferred.values()])
  const sections = reportSectionsContent(report, config, slug)

  return <>
    <Masthead report />
    <main id="contenido" className={styles.report}>
      <header className={styles.cover}>
        <LiquidSculpture scene={8} className={styles.coverSculpture} />
        <div className={`${base.wrap} ${styles.hero}`}>
          <div className={`${base.glass} ${styles.heroPanel}`}>
            <p className={base.eyebrow}><span /> Investigación preliminar con fuentes públicas</p>
            <h1>{report.business.name.text}</h1>
            <div className={styles.byline}><span>{domain}</span>{date && <time dateTime={date}>{new Intl.DateTimeFormat("es-CL", {
              day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
            }).format(new Date(date))}</time>}</div>
            <Evidence kind={report.business.name.kind} ids={report.business.name.sourceIds} numbers={sourceNumbers(report.sources)} />
            <ResearchCounts counts={reportCounts(report)} />
            <div className={styles.heroActions}>
              <ShareButton slug={slug} />
              <a className={base.secondary} href="#sesion-estrategica">Ir a la sesión estratégica ↓</a>
            </div>
          </div>
        </div>
      </header>
      <ReportShell slug={slug} sections={sections} />
      <XrayClose slug={slug} seconds={secondsBetween(createdAt, completedAt)} bookingUrl={bookingUrl}
        company={report.business.name.text.trim() || domain} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
        fixture={demo} emailOffer={emailOffer} />
    </main>
  </>
}
