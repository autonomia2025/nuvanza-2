"use client"

import { useEffect, useState, type FormEvent } from "react"
import { sourceNumbers } from "../../../lib/xray/report-model"
import { type StageStatus, type ValidationQuestion } from "../../../lib/xray/schemas"
import { errorMessage, post, stageLabels, type Progress } from "./client-api"
import { ClaimText, SourceLink, Technology } from "./shared"
import base from "../xray.module.css"
import styles from "./experience.module.css"

const statusLabels: Record<StageStatus, string> = {
  pending: "Pendiente", running: "En curso", done: "Completada", failed: "Falló",
  skipped: "Omitida", skipped_budget: "Por capacidad",
}

function elapsed(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

export function StageList({ progress, active }: { progress: Progress; active: boolean }) {
  const [now, setNow] = useState<number>()
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])
  const seconds = Math.max(0, Math.floor(((active ? now ?? Date.now() : Date.parse(progress.completedAt ?? progress.createdAt))
    - Date.parse(progress.createdAt)) / 1000))
  return (
    <section className={styles.stages} aria-labelledby="stages-heading">
      <div className={styles.metrics}>
        <h2 id="stages-heading">Etapas de investigación</h2>
        <dl><div><dt>Tiempo transcurrido</dt><dd>{elapsed(seconds)}</dd></div><div><dt>Fuentes consultadas</dt><dd>{progress.sourceCount}</dd></div></dl>
      </div>
      <ol>
        {Object.entries(stageLabels).map(([name, label]) => {
          const stage = progress.stages.find((item) => item.name === name)
          const status = stage?.status ?? "pending"
          return <li key={name} data-status={status}>
            <i aria-hidden="true">{status === "done" ? "✓" : status === "failed" ? "!" : status === "running" ? "•" : "–"}</i>
            <span>{label}</span>
            <small>{stage?.reason === "budget" ? "Por capacidad" : statusLabels[status]}
              {stage?.durationMs !== undefined && <span> · {elapsed(Math.floor(stage.durationMs / 1000))}</span>}
            </small>
          </li>
        })}
      </ol>
    </section>
  )
}

export function FirstFindings({ findings }: { findings: NonNullable<Progress["firstFindings"]> }) {
  const { business, technology, sources } = findings
  const numbers = sourceNumbers(sources)
  return (
    <section className={styles.block} aria-labelledby="first-findings">
      <h2 id="first-findings">Primeros hallazgos</h2>
      <div className={styles.findings}>
        <article><h3>Identidad</h3><ClaimText claim={business.name} numbers={numbers} preview /><ClaimText claim={business.summary} numbers={numbers} preview /></article>
        <article><h3>Oferta</h3>{(business.offerings.length ? business.offerings : [business.businessModel]).slice(0, 3).map((claim, i) => <ClaimText key={i} claim={claim} numbers={numbers} preview />)}</article>
        <article><h3>Mercado</h3><ClaimText claim={business.market} numbers={numbers} preview /></article>
        <article><h3>Tecnología observada</h3><Technology signals={technology} numbers={numbers} preview /></article>
      </div>
      {sources.length > 0 && <details className={styles.previewSources} open>
        <summary>Fuentes de los primeros hallazgos</summary>
        <ol>{sources.map((source) => <li key={source.id} id={`hallazgo-fuente-${numbers[source.id]}`}><SourceLink source={source}>{source.title}</SourceLink></li>)}</ol>
      </details>}
    </section>
  )
}

export function Questions({ slug, questions, received }: { slug: string; questions: ValidationQuestion[]; received: boolean }) {
  const [saved, setSaved] = useState(received)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const answers = questions.slice(0, 3).map(({ id }) => ({ questionId: id, text: String(data.get(id) ?? "").trim() })).filter(({ text }) => text)
    if (!answers.length) { setError("Responde al menos una pregunta o continúa sin responder."); return }
    setBusy(true)
    setError("")
    try {
      await post(`/api/xray/runs/${encodeURIComponent(slug)}/answers`, { answers })
      setSaved(true)
    } catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return (
    <details className={styles.questions}>
      <summary>Preguntas consultivas <span>Opcionales</span></summary>
      <p>Agrega contexto para mejorar el análisis. Puedes continuar sin responder.</p>
      {saved ? <p role="status" className={base.formSuccess}>Respuestas guardadas.</p> : (
        <form onSubmit={submit}>
          {questions.slice(0, 3).map(({ id, question }) => <label key={id}>{question}<textarea name={id} rows={2} maxLength={600} /></label>)}
          <button className={base.secondary} type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar respuestas →"}</button>
          {error && <p className={base.error} role="alert">{error}</p>}
        </form>
      )}
    </details>
  )
}
