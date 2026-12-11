import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { resolvePrototype } from "../../../../components/prototype/model"
import fixture from "../../../../lib/xray/fixtures/real-run-nuvanza.json"
import { sourceNumbers } from "../../../../lib/xray/report-model"
import { findVisibleRun } from "../../../../lib/xray/run-access"
import { xrayServices } from "../../../../lib/xray/runtime"
import { ReportSchema, type Opportunity } from "../../../../lib/xray/schemas"
import { LeadForm } from "../../_components/lead-form"
import { reportSectionsContent } from "../../_components/report-sections"
import { BookingLink, ReportShell, ShareButton } from "../../_components/report-shell"
import { Evidence, Masthead } from "../../_components/shared"
import styles from "../../_components/report.module.css"
import base from "../../xray.module.css"

export const metadata: Metadata = {
  title: "Informe · Nuvanza X-Ray",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

function bookingLink(value: string | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined
  } catch { return undefined }
}

async function loadReport(slug: string) {
  if (slug === "demo") {
    if (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV || process.env.XRAY_FIXTURE !== "1") notFound()
    const artifact: { report: unknown; prototype?: unknown } = "report" in fixture ? fixture : { report: fixture }
    const report = ReportSchema.parse(artifact.report)
    const source = report.sources.find(({ origin }) => origin === "site_fetch")
    return { report, prototype: artifact.prototype, domain: source ? new URL(source.url).hostname.replace(/^www\./, "") : "nuvanza.cl",
      date: source?.retrievedAt ?? null, bookingUrl: bookingLink(process.env.XRAY_BOOKING_URL), demo: true }
  }
  const { store, config } = xrayServices()
  const run = await findVisibleRun(store, slug)
  if (!run) notFound()
  if (!run.unlockedAt || run.status !== "completed" || !run.report) redirect(`/xray?run=${encodeURIComponent(slug)}`)
  return { report: run.report, prototype: run.prototype, domain: run.domain,
    date: run.completedAt ?? run.createdAt, bookingUrl: bookingLink(config.XRAY_BOOKING_URL), demo: false }
}

const incentives = [
  "Investigación gratuita", "Inteligencia competitiva", "Demostración conceptual",
  "Sesión estratégica sin costo", "Diagnóstico de procesos internos", "Propuesta personalizada",
]

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { report, prototype, domain, date, bookingUrl, demo } = await loadReport(slug)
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
    <main className={styles.report}>
      <header className={`${base.wrap} ${styles.hero}`}>
        <div>
          <p className={base.eyebrow}><span /> Investigación preliminar con fuentes públicas</p>
          <h1>{report.business.name.text}</h1>
          <div className={styles.byline}><span>{domain}</span>{date && <time dateTime={date}>{new Intl.DateTimeFormat("es-CL", {
            day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
          }).format(new Date(date))}</time>}</div>
          <Evidence kind={report.business.name.kind} ids={report.business.name.sourceIds} numbers={sourceNumbers(report.sources)} />
        </div>
        <div className={styles.heroActions}>
          <BookingLink slug={slug} url={bookingUrl} />
          <ShareButton slug={slug} />
        </div>
      </header>
      <ReportShell slug={slug} sections={sections} bookingUrl={bookingUrl} />
      <section id="sesion-estrategica" className={styles.conversion} tabIndex={-1} aria-labelledby="session-heading">
        <div className={`${base.wrap} ${styles.conversionGrid}`}>
          <div>
            <p className={base.eyebrow}><span /> Sesión estratégica</p>
            <h2 className={base.heading} id="session-heading">Del informe <em>a tu operación.</em></h2>
            <p>Revisemos las oportunidades con tu equipo y definamos un primer paso para validarlas.</p>
            <ul>{incentives.map((incentive) => <li key={incentive}>{incentive}</li>)}</ul>
            <p className={styles.first30}>First 30: los primeros 30 días sin mensualidad de mantenimiento después de una implementación pagada, según condiciones comerciales.</p>
          </div>
          <div>
            {bookingUrl ? <BookingLink slug={slug} url={bookingUrl} /> : <>
              <h3>Solicita una sesión</h3>
              <p>El equipo de Nuvanza te responderá al correo que indiques para coordinar.</p>
              <LeadForm slug={slug} mode="contact" disabled={demo} />
            </>}
          </div>
        </div>
      </section>
    </main>
  </>
}
