import { formatDuration, type reportCounts } from "../../../lib/xray/presentation"
import { LeadForm } from "./lead-form"
import { reportEmailOffer, strategyOffer } from "./offer-copy"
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

function PlanCover({ company }: { company: string }) {
  return <div className={styles.planCover} aria-hidden="true">
    <span className={styles.coverLabel}>NUVANZA X-RAY</span>
    <strong>30 DÍAS.</strong>
    <span className={styles.coverSubtitle}>Una <em>nueva</em> manera de hacer empresa.</span>
    <div className={styles.horizon}>{Array.from({ length: 30 }, (_, index) =>
      <i key={index} style={{ height: `${12 + (index / 29) ** 1.8 * 88}%` }} />)}</div>
    <span className={styles.coverCompany}>{company}</span>
  </div>
}

export function XrayClose({ slug, company, seconds, emailOffer, bookingUrl, siteKey, fixture = false }: {
  slug: string; company: string; seconds?: number; emailOffer: boolean; bookingUrl?: string; siteKey?: string; fixture?: boolean
}) {
  const duration = seconds === undefined ? undefined : formatDuration(seconds)
  return <section id="sesion-estrategica" tabIndex={-1} className={styles.closing} aria-labelledby="session-heading">
    <div className={styles.closingInner}>
      <header className={styles.closingMessage}>
        <p className={styles.label}>Sesión estratégica</p>
        <h2 id="session-heading">
          {fixture && duration ? <>Consultamos las fuentes de esta muestra en <em>{duration}.</em></>
            : duration ? <>Esto lo armamos en <em>{duration}</em> con fuentes públicas.</>
            : <>Armamos este informe con fuentes públicas.</>}
        </h2>
        <p className={styles.invitation}>Imagina lo que podemos hacer juntos con tu equipo y tus datos.</p>
      </header>
      <div className={styles.options} data-pair={emailOffer || undefined}>
        {emailOffer && <section className={styles.option} aria-labelledby="offer-email">
          <h3 id="offer-email">{reportEmailOffer.title}</h3>
          <div className={styles.planDetails}>
            <PlanCover company={company} />
            <ul className={styles.benefits} role="list">
              <li>Tu informe X-Ray completo</li>
              <li>Tu análisis competitivo</li>
              <li>El documento premium «30 días. Una nueva manera de hacer empresa», preparado para {company}</li>
            </ul>
          </div>
          <LeadForm slug={slug} mode="report_email" disabled={fixture} siteKey={siteKey} />
          {fixture && <a className={styles.download} href="/xray/r/demo/plan">Descargar el plan de muestra</a>}
        </section>}
        <section className={`${styles.option} ${styles.strategy}`} aria-labelledby="offer-strategy">
          <h3 id="offer-strategy">{strategyOffer.title}</h3>
          <ul className={styles.benefits} role="list">
            {strategyOffer.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}
          </ul>
          <div className={styles.first30}>
            <p className={styles.label}>Mantenimiento</p>
            <p className={styles.first30Title}>Nuvanza First 30</p>
            <p>{strategyOffer.first30}</p>
          </div>
          <BookingLink slug={slug} url={bookingUrl} fallback="#solicitar-sesion" className={styles.booking}>
            {strategyOffer.title} <span aria-hidden="true">→</span>
          </BookingLink>
          {!bookingUrl && <details className={styles.contact} id="solicitar-sesion" open={!emailOffer || undefined}>
            <summary>Formulario de contacto</summary>
            <LeadForm slug={slug} mode="contact" disabled={fixture} />
          </details>}
        </section>
      </div>
    </div>
  </section>
}
