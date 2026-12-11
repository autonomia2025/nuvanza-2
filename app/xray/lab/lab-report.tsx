import { opportunitySources, reportViewModel } from "../../../lib/xray/report-model"
import type { Source } from "../../../lib/xray/schemas"
import type { Direction, LabRun } from "./lab-data"
import { Arrow, CitedClaim, Evidence } from "./lab-evidence"
import styles from "./lab.module.css"

type Model = ReturnType<typeof reportViewModel>
type Opportunity = Model["opportunities"][number]
const scale = [1, 2, 3, 4, 5]

function Cover({ direction, run, model }: { direction: Direction; run: LabRun; model: Model }) {
  const { report, domain } = run
  const { name } = report.business
  return <header className={styles.cover} id="informe" tabIndex={-1}>
    <div className={styles.coverCopy}>
      <h2>Informe de <span>{name.text}</span></h2>
      <p className={styles.coverDomain}>{domain} <span aria-hidden="true">/</span> Investigación con fuentes públicas</p>
      <Evidence kind={name.kind} ids={name.sourceIds} sources={report.sources} numbers={model.numbers} />
      <p className={styles.coverLead}>{report.executiveSummary.text}</p>
      <Evidence kind={report.executiveSummary.kind} ids={report.executiveSummary.sourceIds} sources={report.sources} numbers={model.numbers} />
      {report.executiveSummary.rationale && <details className={styles.coverRationale}>
        <summary>Fundamento del resumen</summary><p>{report.executiveSummary.rationale}</p>
      </details>}
      <a className={styles.primary} href="#oportunidades">Explorar oportunidades <Arrow direction="down" /></a>
    </div>
    <figure className={styles.coverArt} aria-hidden="true">
      {direction === "a" ? <picture>
        <source media="(max-width: 680px)" srcSet="/assets/img/hero-mobile.webp" />
        <img loading="lazy" alt="" src="/assets/img/hero-desktop.webp" width="2560" height="1098" />
      </picture> : <img loading="lazy" alt="" src="/assets/img/pieza-inteligencia.webp" width="1280" height="1600" />}
    </figure>
    <dl className={styles.reportFacts}>
      <div><dt>Fuentes consultadas</dt><dd>{run.sourceCount}</dd></div>
      <div><dt>Oportunidades</dt><dd>{report.opportunities.length}</dd></div>
      <div><dt>Propuestas de solución</dt><dd>{report.solutions.length}</dd></div>
    </dl>
  </header>
}

function ImpactMatrix({ model }: { model: Model }) {
  return <figure className={styles.matrix} aria-labelledby="matrix-caption">
    <figcaption id="matrix-caption">Impacto × esfuerzo</figcaption>
    <div className={styles.matrixLabels}><span>Impacto <Arrow direction="down" /></span><span>Esfuerzo <Arrow /></span></div>
    <table aria-labelledby="matrix-caption">
      <thead><tr><td />{scale.map((value) => <th scope="col" key={value}><span className={styles.visuallyHidden}>Esfuerzo </span>{value}</th>)}</tr></thead>
      <tbody>{[...scale].reverse().map((impact) => <tr key={impact}>
        <th scope="row"><span className={styles.visuallyHidden}>Impacto </span>{impact}</th>
        {scale.map((effort) => <td key={effort}>
          <div className={styles.matrixCell}>
            {model.scores.get(`${effort}-${impact}`)?.map(({ anchor, number, title }) => <a key={anchor}
              href={`#${anchor}`} aria-label={`${title}. Impacto ${impact} de 5, esfuerzo ${effort} de 5`} title={title}>{number}</a>)}
          </div>
        </td>)}
      </tr>)}</tbody>
    </table>
    <p>Selecciona un punto para abrir su evidencia.</p>
  </figure>
}

function Score({ label, value }: { label: "Impacto" | "Esfuerzo"; value: number }) {
  return <span className={styles.score} data-score={label}>
    <span>{label}</span>
    <span className={styles.ticks} aria-hidden="true">{scale.map((tick) => <i key={tick} data-filled={tick <= value} />)}</span>
    <strong>{value}<span className={styles.visuallyHidden}> de 5</span></strong>
  </span>
}

function OpportunityDetails({ item, direction, sources, numbers }: {
  item: Opportunity; direction: Direction; sources: Source[]; numbers: Model["numbers"]
}) {
  return <details className={styles.opportunity} id={item.anchor}>
    <summary>
      {direction === "a" && <span className={styles.opportunityNumber} aria-hidden="true">{String(item.number).padStart(2, "0")}</span>}
      <span className={styles.opportunityTitle}>{item.title}</span>
      {direction === "b" && <span className={styles.scores}><Score label="Impacto" value={item.impact} /><Score label="Esfuerzo" value={item.effort} /></span>}
      <span className={styles.disclosureIcon} aria-hidden="true" />
    </summary>
    <div className={styles.opportunityBody}>
      {direction === "a" && <div className={styles.scores}><Score label="Impacto" value={item.impact} /><Score label="Esfuerzo" value={item.effort} /></div>}
      <div><h3>Por confirmar</h3><CitedClaim claim={item.problem} sources={sources} numbers={numbers} /></div>
      <div><h3>Qué podríamos probar</h3><CitedClaim claim={item.hypothesis} sources={sources} numbers={numbers} /></div>
      {item.evidence.map((claim, index) => <CitedClaim key={index} claim={claim} sources={sources} numbers={numbers} />)}
    </div>
  </details>
}

function Opportunities({ model, direction, sources }: { model: Model; direction: Direction; sources: Source[] }) {
  return <section className={styles.opportunities} id="oportunidades" tabIndex={-1} aria-labelledby="oportunidades-titulo">
    <header className={styles.reportSectionHeading}>
      <h2 id="oportunidades-titulo">Dónde enfocar <span>el esfuerzo.</span></h2>
      <p>Compara oportunidades por impacto y esfuerzo estimados, en una escala de 1 a 5.</p>
      <Evidence kind="ai_hypothesis" ids={model.opportunities.flatMap(opportunitySources)} sources={sources} numbers={model.numbers} />
    </header>
    <div className={styles.opportunitiesLayout}>
      {direction === "a" && <ImpactMatrix model={model} />}
      <div className={styles.opportunityList}>
        {model.opportunities.map((item) => <OpportunityDetails key={item.id} item={item} direction={direction} sources={sources} numbers={model.numbers} />)}
      </div>
    </div>
  </section>
}

function Invitation({ duration }: { duration: string }) {
  return <section className={styles.invitation} id="sesion" tabIndex={-1} aria-labelledby="sesion-titulo">
    <div className={styles.duration}><strong>{duration}</strong><p>Duración de la investigación</p></div>
    <div className={styles.invitationCopy}>
      <h2 id="sesion-titulo">¿Qué podríamos resolver juntos?</h2>
      <p>Ya tienes por dónde empezar. En una sesión estratégica sin costo, revisemos una oportunidad con tu equipo y definamos cómo probarla.</p>
      <a className={styles.primary} href="/#contacto">Solicitar una sesión <Arrow direction="out" /></a>
    </div>
  </section>
}

export function LabReport({ direction, run }: { direction: Direction; run: LabRun }) {
  const model = reportViewModel(run.report)
  return <article className={styles.report} aria-label="Informe ejecutivo">
    <Cover direction={direction} run={run} model={model} />
    <Opportunities model={model} direction={direction} sources={run.report.sources} />
    <Invitation duration={run.duration} />
  </article>
}
