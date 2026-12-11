import type { ReactNode } from "react"
import type { Claim, EpistemicKind, Source, TechSignal } from "../../../lib/xray/schemas"
import styles from "../xray.module.css"

const epistemicLabels: Record<EpistemicKind, string> = {
  observed: "Observado", user_provided: "Dato del usuario", documented_trend: "Tendencia documentada",
  ai_hypothesis: "Hipótesis IA", unknown: "Desconocido",
}

export function Masthead({ report = false }: { report?: boolean }) {
  return (
    <header className={styles.masthead}>
      <div className={styles.wrap}>
        <a href="/" aria-label="Nuvanza, inicio"><img src="/assets/logo.png" width="143" height="27" alt="Nuvanza" /></a>
        <a href="/xray" className={styles.product}><span /> X-Ray</a>
        <a href={report ? "/xray" : "/#x-ray"} className={styles.mastLink}>{report ? "Nueva investigación" : "Volver a Nuvanza"} <span aria-hidden="true">↗</span></a>
      </div>
    </header>
  )
}

export function Evidence({ kind, ids = [], numbers, previewSources }: {
  kind: EpistemicKind; ids?: string[]; numbers?: Record<string, number>; previewSources?: Source[]
}) {
  return (
    <div className={styles.evidence}>
      <span className={styles.badge} data-kind={kind}>{epistemicLabels[kind]}</span>
      {numbers && <span className={styles.refs}>{[...new Set(ids)].map((id) => {
        const number = numbers[id]
        if (!number) return null
        const source = previewSources?.find((item) => item.id === id)
        if (previewSources && !source) return null
        return source
          ? <a key={id} href={source.url} {...externalLink} aria-label={`Ver fuente ${number}: ${source.title}`}>[{number}]</a>
          : <a key={id} href={`#fuente-${number}`} aria-label={`Ver fuente ${number}`}>[{number}]</a>
      })}</span>}
    </div>
  )
}

export function ClaimText({ claim, numbers }: { claim: Claim; numbers: Record<string, number> }) {
  return (
    <div className={styles.claim}>
      <Evidence kind={claim.kind} ids={claim.sourceIds} numbers={numbers} />
      <p>{claim.text}</p>
      {claim.rationale && (
        <details className={styles.rationale}>
          <summary>Fundamento</summary>
          <p>{claim.rationale}</p>
        </details>
      )}
    </div>
  )
}

export function Technology({ signals, numbers }: { signals: TechSignal[]; numbers: Record<string, number> }) {
  if (!signals.length) return <div className={styles.claim}><Evidence kind="unknown" /><p>Sin señales tecnológicas disponibles.</p></div>
  return <ul className={styles.technology}>{signals.map((signal, index) => (
    <li key={`${signal.name}-${index}`}>
      <Evidence kind="observed" ids={signal.sourceIds} numbers={numbers} />
      <p><strong>{signal.name}</strong> · {signal.category}</p>
      <small>Firma en {signal.evidence.location === "html" ? "HTML" : "encabezados"}: <code>{signal.evidence.pattern}</code></small>
    </li>
  ))}</ul>
}

export const externalLink = { target: "_blank", rel: "noopener noreferrer nofollow" } as const

export function SourceLink({ source, children }: { source: Source; children: ReactNode }) {
  return <a href={source.url} {...externalLink}>{children} <span aria-hidden="true">↗</span></a>
}
