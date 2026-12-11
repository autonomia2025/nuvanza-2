import type { ReactNode } from "react"
import type { Claim, PrototypeConfig, Report } from "../../../lib/xray/schemas"
import { opportunitySources, reportViewModel, type ReportSectionId } from "../../../lib/xray/report-model"
import { stageLabels } from "./client-api"
import { ClaimText, Evidence, SourceLink, Technology } from "./shared"
import { Horizons, ImpactMap, Matrix, OpportunityLinks, ScoreBars, SolutionFlow } from "./report-visuals"
import { DemoArea } from "./demo-area"
import base from "../xray.module.css"
import styles from "./report.module.css"

const industryLabels = { trend: "Tendencia", case: "Caso documentado", automation: "Automatización" }
const sourceLabels = { site_fetch: "Sitio de la empresa", web_search: "Búsqueda web", competitor_fetch: "Sitio de competidor" }
const dateFormat = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
const sentences = new Intl.Segmenter("es-CL", { granularity: "sentence" })

function SectionHead({ label, children }: { label: string; children: ReactNode }) {
  return <header className={styles.sectionHead}>
    <p className={base.eyebrow}><span /> {label}</p>
    <h2 className={base.heading} tabIndex={-1}>{children}</h2>
  </header>
}

function BriefClaim({ claim, numbers }: { claim: Claim; numbers: Record<string, number> }) {
  const first = sentences.segment(claim.text).containing(0)?.segment.trim() ?? claim.text
  if (first === claim.text.trim()) return <ClaimText claim={claim} numbers={numbers} />
  return <div className={base.claim}>
    <Evidence kind={claim.kind} ids={claim.sourceIds} numbers={numbers} />
    <p>{first}</p>
    <details className={styles.disclosure}>
      <summary>Lectura completa</summary>
      <p>{claim.text}</p>
      {claim.rationale && <details className={base.rationale}><summary>Fundamento</summary><p>{claim.rationale}</p></details>}
    </details>
  </div>
}

export function reportSectionsContent(report: Report, prototype: PrototypeConfig | undefined, slug: string): Record<ReportSectionId, ReactNode> {
  const model = reportViewModel(report)
  const { numbers, opportunities } = model
  const { business } = report
  function industryCard({ id, type, claim, region, sourceIds }: Report["industry"][number]) {
    return <article key={id} className={`${base.glass} ${styles.industryCard}`}>
      <h3>{industryLabels[type]}</h3>
      <p className={base.eyebrow}>{region}</p>
      <BriefClaim claim={{ ...claim, sourceIds: [...new Set([...claim.sourceIds, ...sourceIds])] }} numbers={numbers} />
    </article>
  }

  return {
    resumen: <>
      <SectionHead label="Resumen">Lectura <em>ejecutiva.</em></SectionHead>
      <div className={`${base.glass} ${styles.executive}`}><BriefClaim claim={report.executiveSummary} numbers={numbers} /></div>
      <details className={styles.disclosure}>
        <summary>Perfil de la empresa y tecnología observada</summary>
        <div className={styles.summaryGrid}>
          {([
            ["Identidad", business.summary], ["Modelo de negocio", business.businessModel],
            ["Posicionamiento", business.positioning], ["Mercado", business.market], ["Ubicación", business.location],
          ] as const).map(([title, claim]) => <article key={title}><h3>{title}</h3><ClaimText claim={claim} numbers={numbers} /></article>)}
          <article><h3>Tecnología observada</h3><Technology signals={report.technology} numbers={numbers} /></article>
        </div>
      </details>
      {business.offerings.length > 0 && <details className={styles.disclosure}><summary>Oferta observada y por confirmar</summary>
        <ul className={styles.findingList}>{business.offerings.map((claim, index) => <li key={index}><ClaimText claim={claim} numbers={numbers} /></li>)}</ul>
      </details>}
      {report.validationQuestions.length > 0 && <details className={styles.disclosure}>
        <summary>Preguntas por validar ({report.validationQuestions.length})</summary>
        <ol className={styles.validation}>{report.validationQuestions.map(({ id, question, rationale, opportunityIds }, index) =>
          <li key={`${id}-${index}`}>
            <Evidence kind="unknown" ids={model.contextSources(opportunityIds ?? [])} numbers={numbers} />
            <p>{question}</p>{rationale && <small>{rationale}</small>}
            <OpportunityLinks items={model.linkedOpportunities(opportunityIds ?? [])} />
          </li>)}</ol>
      </details>}
      {report.stageNotes.length > 0 && <details className={styles.disclosure}><summary>Límites de la investigación</summary>
        <ul>{report.stageNotes.map(({ stage, detail }) => <li key={stage}><strong>{stageLabels[stage]}</strong> · {detail}</li>)}</ul>
      </details>}
    </>,
    competencia: <>
      <SectionHead label="Competencia">El panorama <em>competitivo.</em></SectionHead>
      <Matrix model={model} company={business.name.text} />
      {model.competitors.length ? <details className={styles.disclosure}>
        <summary>Perfiles de competidores ({model.competitors.length})</summary>
        <div className={styles.rows}>{model.competitors.map((item) => <article key={item.id}>
          <h3>{item.name}</h3>
          {item.urlSource && <p><SourceLink source={item.urlSource}>{new URL(item.url).hostname}</SourceLink></p>}
          <ClaimText claim={item.positioning} numbers={numbers} />
        </article>)}</div>
      </details> : <p>Sin competidores identificados con fuentes citables.</p>}
    </>,
    industria: <>
      <SectionHead label="Industria">Señales <em>del sector.</em></SectionHead>
      {report.industry.length ? <>
        <div className={styles.industryGrid}>{report.industry.slice(0, 3).map(industryCard)}</div>
        {report.industry.length > 3 && <details className={styles.disclosure}>
          <summary>Más hallazgos de industria ({report.industry.length - 3})</summary>
          <div className={styles.industryGrid}>{report.industry.slice(3).map(industryCard)}</div>
        </details>}
      </> : <p>Sin hallazgos de industria disponibles para esta investigación.</p>}
    </>,
    oportunidades: <>
      <SectionHead label="Oportunidades">Dónde <em>enfocar el esfuerzo.</em></SectionHead>
      <ImpactMap model={model} />
      {opportunities.length ? <div className={styles.opportunityGrid}>{opportunities.map((item) =>
        <article key={item.anchor} className={`${base.glass} ${styles.opportunity}`}>
          <details id={item.anchor}>
            <summary>
              <span className={styles.opportunityNumber}>{item.number}</span>
              <span>{item.title}</span>
              <ScoreBars impact={item.impact} effort={item.effort} />
            </summary>
            <div className={styles.hypotheses}>
              <div><h4>Problema posible</h4><ClaimText claim={item.problem} numbers={numbers} /></div>
              <div><h4>Hipótesis a probar</h4><ClaimText claim={item.hypothesis} numbers={numbers} /></div>
            </div>
            {item.evidence.length > 0 && <details className={styles.disclosure}><summary>Evidencia de esta oportunidad ({item.evidence.length})</summary>
              <ul className={styles.findingList}>{item.evidence.map((claim, i) => <li key={i}><ClaimText claim={claim} numbers={numbers} /></li>)}</ul>
            </details>}
          </details>
          <Evidence kind="ai_hypothesis" ids={opportunitySources(item)} numbers={numbers} />
        </article>)}</div> : <p>Sin oportunidades priorizadas en esta investigación.</p>}
    </>,
    soluciones: <>
      <SectionHead label="Soluciones">Qué podríamos <em>construir.</em></SectionHead>
      {prototype && <DemoArea slug={slug} config={prototype} targets={opportunities.map(({ id, anchor, title }) => ({ id, anchor, title }))} />}
      {report.solutions.length ? <div className={styles.solutionGrid}>{report.solutions.map(({ id, title, flow, integrations, opportunityIds }, index) =>
        <article className={`${base.glass} ${styles.solution}`} id={`solucion-${index + 1}`} key={id}>
          <h3>{title}</h3>
          <Evidence kind="ai_hypothesis" ids={model.contextSources(opportunityIds)} numbers={numbers} />
          <SolutionFlow flow={flow} />
          <details className={styles.disclosure}>
            <summary>Detalle de los pasos e integraciones</summary>
            <ol className={styles.findingList}>{flow.map(({ title, description }, step) =>
              <li key={step}><strong>{title}</strong><p>{description}</p></li>)}</ol>
            {integrations.length > 0 && <ul className={styles.integrations}>{integrations.map(({ name, purpose }, index) =>
              <li key={index}><strong>{name}</strong><span>{purpose}</span></li>)}</ul>}
            <OpportunityLinks items={model.linkedOpportunities(opportunityIds)} />
          </details>
        </article>)}</div> : <p>Sin conceptos de solución disponibles para este informe.</p>}
    </>,
    roadmap: <>
      <SectionHead label="Roadmap">De la validación <em>al piloto.</em></SectionHead>
      <Horizons roadmap={report.roadmap} model={model} />
    </>,
    fuentes: <>
      <SectionHead label="Fuentes">La evidencia <em>detrás del análisis.</em></SectionHead>
      <ol className={styles.sources}>
        {report.sources.map((source) => <li id={`fuente-${numbers[source.id]}`} key={source.id} tabIndex={-1}>
          <span className={styles.sourceNumber}>[{numbers[source.id]}]</span>
          <div>
            <h3><SourceLink source={source}>{source.title}</SourceLink></h3>
            <p>{sourceLabels[source.origin]} · {new URL(source.url).hostname} · {dateFormat.format(new Date(source.retrievedAt))}</p>
          </div>
        </li>)}
      </ol>
    </>,
  }
}
