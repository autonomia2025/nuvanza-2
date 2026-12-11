import type { CapabilityStatus, Report } from "../../../lib/xray/schemas"
import { opportunitySources, reportViewModel } from "../../../lib/xray/report-model"
import { ClaimText, Evidence } from "./shared"
import base from "../xray.module.css"
import styles from "./report.module.css"

type Model = ReturnType<typeof reportViewModel>
const statusLabel: Record<CapabilityStatus, string> = { observed: "Observado", not_observed: "No observado", unknown: "Sin dato" }
const statusMark: Record<CapabilityStatus, string> = { observed: "✓", not_observed: "—", unknown: "?" }

export function Matrix({ model, company }: { model: Model; company: string }) {
  const labels = [company, ...model.competitors.map(({ name }) => name)]
  const unread = model.competitors.filter(({ siteRead }) => !siteRead).map(({ name }) => name)
  if (!model.capabilities.length) return <p>Sin datos disponibles para construir la matriz.</p>
  return <div className={styles.matrixGroup}>
    <h3>Capacidades digitales observables</h3>
    <p id="matrix-note">La comparación se limita a las páginas consultadas.</p>
    <div className={styles.legend} aria-label="Leyenda">
      {Object.entries(statusLabel).map(([key, label]) => <span key={key}><b data-status={key}>{statusMark[key as CapabilityStatus]}</b> {label}</span>)}
    </div>
    <p className={styles.scrollHint}>Desliza la tabla para comparar →</p>
    <div className={styles.matrixScroll} tabIndex={0} role="region" aria-label="Matriz de capacidades con desplazamiento horizontal">
      <table className={styles.matrix} aria-describedby="matrix-note">
        <thead><tr><th scope="col">Capacidad</th>{labels.map((name, i) => <th scope="col" key={i}>{name}</th>)}</tr></thead>
        <tbody>{model.capabilities.map(({ id, label, cells }) =>
          <tr key={id}>
            <th scope="row">{label}</th>
            {cells.map((cell, index) => {
              const sourceIds = [...new Set(cell.evidence.flatMap((claim) => claim.sourceIds))]
              return <td key={index} data-status={cell.status}>
                <span aria-label={statusLabel[cell.status]} role="img" title={statusLabel[cell.status]}>{statusMark[cell.status]}</span>
                {sourceIds.length > 0 && <sup>{sourceIds.map((id) => <a key={id} href={`#fuente-${model.numbers[id]}`} aria-label={`Ver fuente ${model.numbers[id]}`}>[{model.numbers[id]}]</a>)}</sup>}
              </td>
            })}
          </tr>)}</tbody>
      </table>
    </div>
    {unread.length > 0 && <details className={styles.disclosure}>
      <summary>Alcance de la comparación</summary>
      <p>Sin lectura directa de {new Intl.ListFormat("es-CL").format(unread)}. Las menciones externas sirven como referencia y sus capacidades quedan «sin dato».</p>
    </details>}
    <details className={styles.disclosure}>
      <summary>Evidencia de la matriz</summary>
      <div className={styles.rows}>{model.capabilities.map(({ id, label, cells }) => {
        if (!cells.some(({ evidence }) => evidence.length)) return null
        return <article key={id}><h4>{label}</h4>
          {cells.map((cell, index) => cell.evidence.length > 0 && <div key={index}>
            <strong>{labels[index]} · {statusLabel[cell.status]}</strong>
            {cell.evidence.map((claim, i) => <ClaimText key={i} claim={claim} numbers={model.numbers} />)}
          </div>)}
        </article>
      })}</div>
    </details>
  </div>
}

const scale = [1, 2, 3, 4, 5]

export function ImpactMap({ model }: { model: Model }) {
  if (!model.opportunities.length) return null
  return <figure className={styles.impact}>
    <div className={styles.impactCopy}>
      <h3>Impacto × esfuerzo</h3>
      <Evidence kind="ai_hypothesis" ids={model.opportunities.flatMap(opportunitySources)} numbers={model.numbers} />
      <p>Estimaciones preliminares en una escala de 1 a 5. Selecciona un punto para ir a la oportunidad.</p>
    </div>
    <div className={styles.chart}>
      <p>Impacto ↑</p>
      <div className={styles.chartGrid}>
        {[...scale].reverse().map((impact) => <div className={styles.chartRow} key={impact}>
          <span>{impact}</span>
          {scale.map((effort) => <div className={styles.chartCell} key={effort}>
            {model.scores.get(`${effort}-${impact}`)?.map(({ number, title, anchor }) =>
              <a key={anchor} href={`#${anchor}`} aria-label={`${title}. Impacto ${impact} de 5, esfuerzo ${effort} de 5`} title={title}>{number}</a>)}
          </div>)}
        </div>)}
        <div className={styles.chartAxis}><span />{scale.map((value) => <span key={value}>{value}</span>)}</div>
      </div>
      <p>Esfuerzo →</p>
    </div>
  </figure>
}

export function SolutionFlow({ flow }: { flow: Report["solutions"][number]["flow"] }) {
  return <ol className={styles.solutionFlow}>
    {flow.map(({ title }, index) => <li key={index}>
      <span aria-hidden="true">{index + 1}</span><h4>{title}</h4>
    </li>)}
  </ol>
}

export function ScoreBars({ impact, effort }: { impact: number; effort: number }) {
  return <span className={styles.scoreBars}>
    {([["Impacto", impact], ["Esfuerzo", effort]] as const).map(([label, value]) =>
      <span key={label} className={styles.scoreBar} data-measure={label}>
        <span>{label} <b>{value}/5</b></span>
        <span aria-hidden="true" className={styles.barTrack}>{scale.map((step) => <i key={step} data-filled={step <= value} />)}</span>
      </span>)}
  </span>
}

export function OpportunityLinks({ items }: { items: Model["opportunities"] }) {
  if (!items.length) return null
  return <ul className={styles.opportunityLinks}>
    {items.map(({ anchor, title }) => <li key={anchor}><a href={`#${anchor}`}>{title} ↗</a></li>)}
  </ul>
}

export function Horizons({ roadmap, model }: { roadmap: Report["roadmap"]; model: Model }) {
  const horizons = [["Corto plazo", roadmap.shortTerm], ["Mediano plazo", roadmap.mediumTerm], ["Largo plazo", roadmap.longTerm]] as const
  return <ol className={styles.horizons}>
    {horizons.map(([title, { objective, actions, opportunityIds }]) => <li key={title}>
      <p className={base.eyebrow}><span /> {title}</p>
      <h3>{objective}</h3>
      <Evidence kind="ai_hypothesis" ids={model.contextSources(opportunityIds)} numbers={model.numbers} />
      <details className={styles.disclosure}><summary>Acciones ({actions.length})</summary>
        <ul>{actions.map((action, i) => <li key={i}>{action}</li>)}</ul>
        <OpportunityLinks items={model.linkedOpportunities(opportunityIds)} />
      </details>
    </li>)}
  </ol>
}
