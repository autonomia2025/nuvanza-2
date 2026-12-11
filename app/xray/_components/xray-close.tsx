import { formatDuration, type reportCounts } from "../../../lib/xray/presentation"
import { LeadForm } from "./lead-form"
import { reportEmailOffer } from "./offer-copy"
import { BookingLink } from "./report-shell"
import styles from "./close.module.css"

const labels = { sources: "Fuentes", competitors: "Competidores", opportunities: "Oportunidades", solutions: "Propuestas" } as const

export function ResearchCounts({ counts }: { counts: ReturnType<typeof reportCounts> }) {
  return <dl className={styles.counts}>
    {Object.entries(labels).map(([key, label]) => <div key={key}>
      <dt>{label}</dt><dd>{counts[key as keyof typeof labels]}</dd>
    </div>)}
  </dl>
}

export function XrayClose({ slug, seconds, emailOffer, bookingUrl, fixture = false }: {
  slug: string; seconds?: number; emailOffer: boolean; bookingUrl?: string; fixture?: boolean
}) {
  const duration = seconds === undefined ? undefined : formatDuration(seconds)
  const contact = <details className={styles.contact} id="solicitar-sesion" open={!emailOffer || undefined}>
    <summary>Formulario de contacto</summary>
    <LeadForm slug={slug} mode="contact" disabled={fixture} />
  </details>
  return <section id="sesion-estrategica" tabIndex={-1} className={styles.closing} aria-labelledby="session-heading">
    <div className={styles.closingInner}>
      <div className={styles.closingMessage}>
        <p className={styles.label}>Sesión estratégica</p>
        <h2 id="session-heading">
          {fixture && duration ? <>Consultamos las fuentes de esta muestra en <em>{duration}.</em></>
            : duration ? <>Esto lo armamos en <em>{duration}</em> con fuentes públicas.</>
            : <>Armamos este informe con fuentes públicas.</>}
        </h2>
        <p className={styles.invitation}>Imagina lo que podemos hacer juntos con tu equipo y tus datos.</p>
        <BookingLink slug={slug} url={bookingUrl} fallback="#solicitar-sesion" className={styles.booking} />
        {emailOffer && !bookingUrl && contact}
      </div>
      {!emailOffer && contact}
      <p className={styles.first30}>First 30: los primeros 30 días sin mensualidad de mantenimiento después de una implementación pagada, según condiciones comerciales.</p>
      {emailOffer && <details className={styles.email}>
        <summary><strong>{reportEmailOffer.title}</strong><span>{reportEmailOffer.description}</span></summary>
        <LeadForm slug={slug} mode="report_email" disabled={fixture} />
      </details>}
    </div>
  </section>
}
