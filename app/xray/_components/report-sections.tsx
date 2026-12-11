import type { ReactNode } from "react"
import type { PrototypeConfig, Report } from "../../../lib/xray/schemas"
import { opportunitySources, reportViewModel, type ReportSectionId } from "../../../lib/xray/report-model"
import { stageLabels } from "./client-api"
import { ClaimText, Evidence, SourceLink, Technology } from "./shared"
import { Horizons, ImpactMap, Matrix, OpportunityLinks, SolutionFlow } from "./report-visuals"
import { DemoArea } from "./demo-area"
import base from "../xray.module.css"
import styles from "./report.module.css"

const industryLabels = { trend: "Tendencia", case: "Caso documentado", automation: "Automatización" }
const sourceLabels = { site_fetch: "Sitio de la empresa", web_search: "Búsqueda web", competitor_fetch: "Sitio de competidor" }
const dateFormat = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

function SectionHead({ label, children, description }: { label: string; children: ReactNode; description?: string }) {
  return <header className={styles.sectionHead}>
    <p className={base.eyebrow}><span /> {label}</p>
    <h2 className={base.heading} tabIndex={-1}>{children}</h2>
    {description && <p className={base.bodyLead}>{description}</p>}
  </header>
}

export function reportSectionsContent(report: Report, prototype: PrototypeConfig | undefined, slug: string): Record<ReportSectionId, ReactNode> {
  const model = reportViewModel(report)
  const { numbers, opportunities } = model
  const { business } = report
  return {
    resumen: <>
      <SectionHead label="Resumen">Lectura <em>ejecutiva.</em></SectionHead>
      <div className={styles.executive}><ClaimText claim={report.executiveSummary} numbers={numbers} /></div>
      <div className={styles.summaryGrid}>
        {([
          ["Identidad", business.summary], ["Modelo de negocio", business.businessModel],
          ["Posicionamiento", business.positioning], ["Mercado", business.market], ["Ubicación", business.location],
        ] as const).map(([title, claim]) => <article key={title}><h3>{title}</h3><ClaimText claim={claim} numbers={numbers} /></article>)}
        <article><h3>Tecnología observada</h3><Technology signals={report.technology} numbers={numbers} /></article>
      </div>
      {business.offerings.length > 0 && <details className={styles.disclosure}><summary>Oferta observada y por confirmar</summary>
        <ul className={styles.findingList}>{business.offerings.map((claim, index) => <li key={index}><ClaimText claim={claim} numbers={numbers} /></li>)}</ul>
      </details>}
      {report.validationQuestions.length > 0 && <details className={styles.disclosure} open>
        <summary>Preguntas por validar</summary>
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
      {model.competitors.length > 0 ? <details className={styles.disclosure}>
        <summary>Perfiles de competidores ({model.competitors.length})</summary>
        <div className={styles.rows}>{model.competitors.map((item) => <article key={item.id}>
          <h3>{item.name}</h3>
          {item.urlSource && <p className={base.muted}><SourceLink source={item.urlSource}>{new URL(item.url).hostname}</SourceLink></p>}
          <ClaimText claim={item.positioning} numbers={numbers} />
        </article>)}</div>
      </details> : <p>Sin competidores identificados con fuentes citables.</p>}
    </>,
    industria: <>
      <SectionHead label="Industria" description="Tendencias, casos y automatizaciones encontrados en fuentes públicas.">Señales <em>del sector.</em></SectionHead>
      {report.industry.length ? <div className={styles.industryGroups}>
        {(["trend", "case", "automation"] as const).map((type) => {
          const items = report.industry.filter((item) => item.type === type)
          if (!items.length) return null
          return <section key={type} className={styles.industryGroup}>
            <h3>{type === "trend" ? "Tendencias" : type === "case" ? "Casos documentados" : "Automatizaciones"}</h3>
            {items.map(({ id, claim, region, sourceIds }) => <article key={id}>
              <p className={base.eyebrow}>{industryLabels[type]} · {region}</p>
              <ClaimText claim={{ ...claim, sourceIds: [...new Set([...claim.sourceIds, ...sourceIds])] }} numbers={numbers} />
            </article>)}
          </section>
        })}
      </div> : <p>Sin hallazgos de industria disponibles para esta investigación.</p>}
    </>,
    oportunidades: <>
      <SectionHead label="Oportunidades">Dónde <em>enfocar el esfuerzo.</em></SectionHead>
      <ImpactMap model={model} />
      {opportunities.length ? <div className={styles.rows}>{opportunities.map((item) =>
        <article id={item.anchor} key={item.anchor} tabIndex={-1}>
          <div className={styles.opportunityHeading}><span>{String(item.number).padStart(2, "0")}</span><h3>{item.title}</h3></div>
          <div className={styles.hypotheses}>
            <div><h4>Problema posible</h4><ClaimText claim={item.problem} numbers={numbers} /></div>
            <div><h4>Hipótesis a probar</h4><ClaimText claim={item.hypothesis} numbers={numbers} /></div>
          </div>
          {item.evidence.length > 0 && <details className={styles.disclosure}><summary>Evidencia de esta oportunidad ({item.evidence.length})</summary>
            <ul className={styles.findingList}>{item.evidence.map((claim, i) => <li key={i}><ClaimText claim={claim} numbers={numbers} /></li>)}</ul>
          </details>}
        </article>)}</div> : <p>Sin oportunidades priorizadas en esta investigación.</p>}
    </>,
    soluciones: <>
      <SectionHead label="Soluciones" description="Flujos e integraciones para evaluar con quienes hacen el trabajo.">Qué podríamos <em>construir.</em></SectionHead>
      {prototype && <DemoArea slug={slug} config={prototype} targets={opportunities.map(({ id, anchor, title }) => ({ id, anchor, title }))} />}
      {report.solutions.length ? <div className={styles.rows}>{report.solutions.map(({ id, title, flow, integrations, opportunityIds }, index) =>
        <article id={`solucion-${index + 1}`} key={id}>
          <h3>{title}</h3>
          <Evidence kind="ai_hypothesis" ids={model.contextSources(opportunityIds)} numbers={numbers} />
          <OpportunityLinks items={model.linkedOpportunities(opportunityIds)} />
          <SolutionFlow flow={flow} />
          {integrations.length > 0 && <details className={styles.disclosure} open>
            <summary>Integraciones potenciales</summary>
            <ul className={styles.integrations}>{integrations.map(({ name, purpose }, index) =>
              <li key={index}><strong>{name}</strong><span>{purpose}</span></li>)}</ul>
          </details>}
        </article>)}</div> : <p>Sin conceptos de solución disponibles para este informe.</p>}
    </>,
    roadmap: <>
      <SectionHead label="Roadmap" description="Una secuencia preliminar para revisar con el equipo.">De la validación <em>al piloto.</em></SectionHead>
      <Horizons roadmap={report.roadmap} model={model} />
    </>,
    fuentes: <>
      <SectionHead label="Fuentes" description="Referencias citadas a lo largo del informe.">La evidencia <em>detrás del análisis.</em></SectionHead>
      <ol className={styles.sources}>
        {report.sources.map((source) => <li id={`fuente-${numbers[source.id]}`} key={source.id} tabIndex={-1}>
          <span className={styles.sourceNumber} aria-hidden="true">[{numbers[source.id]}]</span>
          <div>
            <p className={base.eyebrow}>{sourceLabels[source.origin]} · {dateFormat.format(new Date(source.retrievedAt))}</p>
            <h3><SourceLink source={source}>{source.title}</SourceLink></h3>
            <p className={base.muted}>{new URL(source.url).hostname}</p>
          </div>
        </li>)}
      </ol>
    </>,
  }
}
