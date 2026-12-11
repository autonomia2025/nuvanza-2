"use client"

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { LiquidSculpture } from "../../../components/xray-visual/liquid-sculpture"
import { adjacentScene, displayedScene, formatClock, latestScene, sceneTitles, secondsBetween, unlockedScenes, type Scene } from "../../../lib/xray/presentation"
import { sourceNumbers } from "../../../lib/xray/report-model"
import type { Source, StageStatus, ValidationQuestion } from "../../../lib/xray/schemas"
import { errorMessage, post, RequestError, stageLabels, type Progress } from "./client-api"
import { LeadForm } from "./lead-form"
import { reportEmailOffer, strategyOffer } from "./offer-copy"
import { BookingLink } from "./report-shell"
import { Evidence, externalLink, SourceLink } from "./shared"
import { ResearchCounts } from "./xray-close"
import base from "../xray.module.css"
import styles from "./presentation.module.css"

const statusLabels: Record<StageStatus, string> = {
  pending: "Pendiente", running: "En curso", done: "Completada", failed: "Falló", skipped: "Omitida", skipped_budget: "Por capacidad",
}

const headings: Record<Scene, [string, string]> = {
  1: ["Leyendo ", "tu sitio"], 2: ["Quién ", "eres"], 3: ["Tu ", "contexto"],
  4: ["Tu ", "competencia"], 5: ["Tu ", "industria"], 6: ["Dónde hay ", "espacio"],
  7: ["Qué podríamos ", "construir"], 8: ["Tu informe ", "está listo"],
}
const sentences = new Intl.Segmenter("es-CL", { granularity: "sentence" })

export const inProgress = (status: Progress["status"]) => status === "queued" || status === "running"

function Elapsed({ createdAt, completedAt, active, snapshotAt }: {
  createdAt?: string; completedAt?: string; active: boolean; snapshotAt?: number
}) {
  const [now, setNow] = useState<number>()
  useEffect(() => {
    if (!active || snapshotAt !== undefined) return
    const tick = () => setNow(Date.now())
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [active, snapshotAt])
  const seconds = secondsBetween(createdAt, active ? snapshotAt ?? now : completedAt)
  return <span className={styles.clock} aria-label="Tiempo transcurrido">{seconds === undefined ? "—" : formatClock(seconds)}</span>
}

function StageRail({ progress, privatePath }: { progress?: Progress; privatePath: string }) {
  return <details className={styles.stageRail}>
    <summary><span className={styles.stageTicks} aria-hidden="true">
      {progress?.stages.map(({ name, status }) => <i key={name} data-status={status} />)}
    </span><span>Etapas</span></summary>
    <div className={`${base.glass} ${styles.stageDetails}`}>
      <ol>
        {progress?.stages.map(({ name, status, reason, durationMs }) =>
          <li key={name} data-status={status}>
            <span>{stageLabels[name]}</span>
            <small>{reason === "budget" ? "Por capacidad" : statusLabels[status]}
              {durationMs !== undefined && ` · ${formatClock(Math.floor(durationMs / 1000))}`}
            </small>
          </li>)}
      </ol>
      {privatePath && <a href={privatePath}>Enlace privado para retomar ↗</a>}
    </div>
  </details>
}

function Glass({ title, children }: { title: string; children?: ReactNode }) {
  return <article className={`${base.glass} ${styles.glass}`}>{title && <h2>{title}</h2>}{children}</article>
}

function Findings({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${styles.findings} ${className}`}>{children}</div>
}

function Pages({ findings, count }: { findings: NonNullable<Progress["firstFindings"]>; count: number }) {
  return <Glass title="">
    <div className={styles.readStats}>
      <div><strong>{findings.sources.length}</strong><span>Páginas leídas</span></div>
      <div><strong>{count}</strong><span>Fuentes consultadas</span></div>
    </div>
    <ul className={styles.links}>{findings.sources.map((source) => <li key={source.id}><SourceLink source={source}>{source.title}</SourceLink></li>)}</ul>
  </Glass>
}

function excerpt(text: string, limit: number) {
  const normalized = text.replace(/\s+/g, " ").trim()
  if (normalized.length <= limit) return normalized
  const cut = normalized.slice(0, limit - 1)
  const lastSpace = cut.lastIndexOf(" ")
  return `${lastSpace >= limit * .8 ? cut.slice(0, lastSpace) : cut}…`
}

function Identity({ findings }: { findings: NonNullable<Progress["firstFindings"]> }) {
  const { business, technology, sources } = findings
  if (!business) return null
  const numbers = sourceNumbers(sources)
  const offer = business.offerings[0] ?? business.businessModel
  const firstSentence = sentences.segment(offer.text).containing(0)?.segment ?? offer.text
  return <Glass title="">
    <div className={styles.identity}>
      <h2>{business.name.text}</h2>
      <Evidence kind={business.name.kind} ids={business.name.sourceIds} numbers={numbers} previewSources={sources} />
    </div>
    <div>
      <p>{excerpt(firstSentence, 140)}</p>
      <Evidence kind={offer.kind} ids={offer.sourceIds} numbers={numbers} previewSources={sources} />
    </div>
    {technology.length > 0 && <div className={styles.tech}>
      <h3>Tecnología observada</h3>
      <ul className={styles.techChips}>{technology.map((signal, index) =>
        <li key={`${signal.name}-${index}`}>{signal.name}</li>)}</ul>
      <Evidence kind="observed" ids={technology.flatMap((signal) => signal.sourceIds)} numbers={numbers} previewSources={sources} />
    </div>}
  </Glass>
}

type Answers = Record<string, string>
function Questions({ slug, questions, received, open, fixture, answers, onChange, onSaved }: {
  slug: string; questions: ValidationQuestion[]; received: boolean; open: boolean; fixture: boolean
  answers: Answers; onChange: (value: Answers) => void; onSaved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = questions.slice(0, 3).map(({ id }) => ({ questionId: id, text: (answers[id] ?? "").trim() })).filter(({ text }) => text)
    if (!data.length) { setError("Responde al menos una pregunta o continúa sin responder."); return }
    if (fixture) { onSaved(); return }
    setBusy(true)
    setError("")
    try {
      await post(`/api/xray/runs/${encodeURIComponent(slug)}/answers`, { answers: data })
      onSaved()
    } catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <Glass title="Preguntas opcionales">
    {received ? <p role="status">{fixture ? "Respuestas guardadas para esta revisión." : "Respuestas guardadas."}</p>
      : !open ? <p>Las preguntas de esta investigación ya se cerraron.</p>
        : questions.length === 0 ? <p>La investigación puede seguir con las fuentes disponibles.</p>
          : <>
            <p>Agrega contexto mientras seguimos investigando.</p>
            <form className={styles.questions} onSubmit={submit}>
              {questions.slice(0, 3).map(({ id, question }) => <label key={id}>{question}
                <textarea name={id} rows={1} maxLength={600} value={answers[id] ?? ""}
                  onChange={(event) => onChange({ ...answers, [id]: event.target.value })} />
              </label>)}
              <button className={base.secondary} type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar respuestas →"}</button>
              {error && <p className={base.error} role="alert">{error}</p>}
            </form>
          </>}
  </Glass>
}

function noFindings(text: string) {
  return <Glass title=""><p>{text}</p></Glass>
}

function DemoPreview({ title, steps }: { title: string; steps: string[] }) {
  return <div className={styles.demoPreview}>
    <span>Vista previa de la demostración</span>
    <strong>{title}</strong>
    <ol className={styles.demoDiagram}>
      {steps.map((step, index) => <li key={index}>{step}</li>)}
    </ol>
    <small>Flujo preliminar · demostración conceptual</small>
  </div>
}

function LiveCards({ scene, live, sources }: { scene: Scene; live?: Progress["live"]; sources: Source[] }) {
  if (scene === 4) return live?.competitors.length ? <Findings className={styles.competitors}>{live.competitors.map(({ id, name, url }) =>
    <Glass key={id} title={name}><a href={url} {...externalLink}>{new URL(url).hostname} ↗</a></Glass>)}</Findings>
    : noFindings("Sin competidores con fuentes citables en esta etapa.")
  if (scene === 5) {
    if (!live?.industry.length) return noFindings("Sin tendencias documentadas en las fuentes consultadas.")
    const numbers = sourceNumbers(sources)
    return <Findings>{live.industry.slice(0, 2).map(({ id, text, sourceIds }) =>
      <Glass key={id} title=""><p>{excerpt(text, 180)}</p>
        <Evidence kind="documented_trend" ids={sourceIds} numbers={numbers} previewSources={sources} />
      </Glass>)}</Findings>
  }
  if (scene === 6) {
    if (!live?.opportunities.length) return noFindings("Sin oportunidades preliminares disponibles.")
    const visible = live.opportunities.slice(0, 3)
    const remaining = live.opportunities.length - visible.length
    return <Findings className={styles.opportunities}>{visible.map(({ id, title, impact, effort }) =>
      <Glass key={id} title={title}>
        <dl className={styles.scores}><div><dt>Impacto</dt><dd>{impact}/5</dd></div><div><dt>Esfuerzo</dt><dd>{effort}/5</dd></div></dl>
      </Glass>)}
      {remaining > 0 && <p className={styles.moreFindings}>+{remaining} más en tu informe</p>}
    </Findings>
  }
  if (scene === 7) return live?.solutions.length ? <Findings>
    <Glass title=""><DemoPreview title={live.solutions[0].title} steps={live.solutions[0].previewSteps ?? []} /></Glass>
    {live.solutions.slice(1, 2).map(({ id, title }) => <Glass key={id} title={title}><p className={styles.review}>En revisión</p></Glass>)}
    {live.solutions.length > 2 && <p className={styles.moreFindings}>+{live.solutions.length - 2} más en tu informe</p>}
  </Findings> : noFindings("Sin propuestas preliminares disponibles.")
  return null
}

/** What the last scene offers: the plan by email and the strategy session. Set by the server. */
export type CloseOffer = { emailOffer: boolean; bookingUrl?: string; siteKey?: string }

// The two ways forward, the same ones that close the report: receive the report and plan, or book the session.
function ReadyOffer({ progress, slug, offer, fixture }: { progress: Progress; slug: string; offer: CloseOffer; fixture: boolean }) {
  const report = `/xray/r/${encodeURIComponent(slug)}`
  const dialog = useRef<HTMLDialogElement>(null)
  const [sent, setSent] = useState(false)
  return <Glass title="">
    {progress.counts && <ResearchCounts counts={progress.counts} />}
    <div className={styles.readyActions}>
      <button className={base.button} onClick={() => {
        dialog.current?.showModal()
        dialog.current?.querySelector("input")?.focus()
      }}>{reportEmailOffer.title} →</button>
      <BookingLink slug={slug} url={offer.bookingUrl} secondary>{strategyOffer.title} <span aria-hidden="true">↗</span></BookingLink>
    </div>
    <dialog className={`${styles.accessDialog} ${styles.planDialog}`} ref={dialog} aria-labelledby="plan-heading">
      <div className={styles.dialogHeader}>
        <h2 id="plan-heading">{reportEmailOffer.title}</h2>
        <button type="button" className={base.textButton} onClick={() => dialog.current?.close()}>Cerrar</button>
      </div>
      <p>Te enviamos tu informe X-Ray completo, tu análisis competitivo y el documento «30 días. Una nueva manera de hacer empresa».</p>
      <LeadForm slug={slug} mode="report_email" siteKey={offer.siteKey} disabled={fixture} onSaved={() => setSent(true)} />
      {sent && <a className={`${base.button} ${styles.openReport}`} href={report}>Abrir mi informe →</a>}
    </dialog>
  </Glass>
}

function Ready({ progress, slug, offer, fixture }: { progress: Progress; slug: string; offer?: CloseOffer; fixture: boolean }) {
  if (offer?.emailOffer && offer.bookingUrl) return <ReadyOffer progress={progress} slug={slug} offer={offer} fixture={fixture} />
  return <ReadyAccess progress={progress} slug={slug} />
}

function ReadyAccess({ progress, slug }: { progress: Progress; slug: string }) {
  const report = `/xray/r/${encodeURIComponent(slug)}`
  const [reportAnchor, setReportAnchor] = useState("")
  const accessDialog = useRef<HTMLDialogElement>(null)
  const hasDemo = Boolean(progress.counts?.opportunities || progress.counts?.solutions)

  function requestAccess(anchor: string) {
    setReportAnchor(anchor)
    accessDialog.current?.showModal()
    accessDialog.current?.querySelector("input")?.focus()
  }

  return <Glass title="">
    {progress.counts && <ResearchCounts counts={progress.counts} />}
    <div className={styles.readyActions}>
      {progress.unlocked ? <a className={base.button} href={report}>Abrir mi informe →</a>
        : <button className={base.button} onClick={() => requestAccess("")}>Abrir mi informe →</button>}
      {hasDemo && (progress.unlocked ? <a className={base.secondary} href={`${report}#demostracion`}>Ver la demostración →</a>
        : <button className={base.secondary} onClick={() => requestAccess("#demostracion")}>Ver la demostración →</button>)}
    </div>
    {progress.unlocked ? <a className={styles.sessionLink} href={`${report}#sesion-estrategica`}>Agendar una sesión estratégica ↗</a>
      : <button className={styles.sessionLink} onClick={() => requestAccess("#sesion-estrategica")}>Agendar una sesión estratégica ↗</button>}
    {!progress.unlocked && <dialog className={styles.accessDialog} ref={accessDialog} aria-labelledby="access-heading">
      <div className={styles.dialogHeader}>
        <h2 id="access-heading">Desbloquea tu informe</h2>
        <button type="button" className={base.textButton} onClick={() => accessDialog.current?.close()}>Cerrar</button>
      </div>
      <p>Usa tu correo profesional para abrir el informe completo.</p>
      <LeadForm slug={slug} mode="unlock" reportAnchor={reportAnchor} />
    </dialog>}
  </Glass>
}

export function ProgressDeck({ progress, slug, privatePath = "", fixture = false, initialScene, snapshotAt,
  pollError, onRetry, onReset, offer }: {
  progress?: Progress; slug: string; privatePath?: string; fixture?: boolean; offer?: CloseOffer
  initialScene?: Scene; snapshotAt?: number; pollError?: string; onRetry?: () => void; onReset?: () => void
}) {
  const [pinned, setPinned] = useState<Scene | undefined>(initialScene)
  const [answers, setAnswers] = useState<Answers>({})
  const [saved, setSaved] = useState(false)
  const latest = latestScene(progress)
  const current = displayedScene(progress, pinned)
  const scenes = unlockedScenes(progress)
  const active = !progress || inProgress(progress.status)
  const latestTitle = sceneTitles[latest - 1]
  const heading = useRef<HTMLHeadingElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const slide = useRef<HTMLDivElement>(null)
  const shouldFocus = useRef(false)
  const touch = useRef<{ x: number; y: number }>(null)
  const [direction, setDirection] = useState(1)
  const [scrollEdges, setScrollEdges] = useState({ before: false, after: false })

  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const panel = content.current
    const findings = slide.current
    if (!panel || !findings) return
    panel.scrollTop = 0
    const measure = () => {
      const before = panel.scrollTop > 1
      const after = panel.scrollHeight - panel.clientHeight - panel.scrollTop > 1
      setScrollEdges((edges) => edges.before === before && edges.after === after ? edges : { before, after })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(panel)
    observer.observe(findings)
    panel.addEventListener("scroll", measure, { passive: true })
    findings.addEventListener("animationend", measure)
    if (shouldFocus.current) {
      heading.current?.focus({ preventScroll: true })
      shouldFocus.current = false
    }
    return () => {
      observer.disconnect()
      panel.removeEventListener("scroll", measure)
      findings.removeEventListener("animationend", measure)
    }
  }, [current])

  function move(scene: Scene) {
    if (scene === current || !scenes.includes(scene)) return
    shouldFocus.current = true
    setDirection(Math.sign(scene - current))
    setPinned(scene === latest ? undefined : scene)
  }

  function step(direction: -1 | 1) {
    const next = adjacentScene(scenes, current, direction)
    if (next) move(next)
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if ((event.target as HTMLElement).closest("input,textarea,select,dialog,[contenteditable]")) return
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    step(event.key === "ArrowLeft" ? -1 : 1)
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    touch.current = null
    if (event.pointerType === "touch" && !(event.target as HTMLElement).closest("a,button,input,textarea,summary,label,dialog")) {
      touch.current = { x: event.clientX, y: event.clientY }
    }
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    if (!touch.current) return
    const dx = event.clientX - touch.current.x
    const dy = event.clientY - touch.current.y
    touch.current = null
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx > 0 ? -1 : 1)
  }

  const failure = progress?.status === "failed" ? new RequestError(progress.failure ?? "failed").message : undefined
  const budget = progress?.status === "budget_exhausted"
  const first = progress?.firstFindings
  const runningStage = progress?.stages.find(({ status }) => status === "running")
  const waiting = current === 1 && !progress?.stages.some(({ name, status }) => name === "fetch_site" && status === "done")
  const [headingStart, headingEnd] = headings[current]
  const questionsOpen = progress?.stages.some(({ name, status }) => name === "opportunities" && status === "pending") ?? false

  return <main id="contenido" className={styles.deck} data-scene={current} onKeyDown={onKeyDown}
    onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { touch.current = null }}>
    <div className={styles.topline}>
      <p className={styles.domain}>{progress?.domain ?? "Nuvanza X-Ray"}{fixture && <span> · Muestra local</span>}</p>
      <div className={styles.stageMeta}>
        <StageRail progress={progress} privatePath={privatePath} />
        <Elapsed active={active} createdAt={progress?.createdAt} completedAt={progress?.completedAt} snapshotAt={snapshotAt} />
      </div>
    </div>
    <div className={styles.screen}>
      <div className={styles.art}><LiquidSculpture scene={current} className={styles.sculpture} /></div>
      <div className={styles.sceneHead}>
        <h1 tabIndex={-1} ref={heading}><span className={styles.sceneTitle} key={current} data-direction={direction}>
          {headingStart}<em>{headingEnd}</em>
        </span></h1>
        {current >= 2 && current <= 7 && <p>Hallazgos en revisión</p>}
      </div>
      <div className={styles.scenePanel} data-scroll-before={scrollEdges.before} data-scroll-after={scrollEdges.after}>
        <div className={styles.sceneContent} ref={content} role="region" aria-label="Hallazgos de la escena"
          tabIndex={scrollEdges.before || scrollEdges.after ? 0 : undefined}
          onFocusCapture={() => { if (active) setPinned(current) }} onBlurCapture={(event) => {
            if (active && current === latest && !event.currentTarget.contains(event.relatedTarget)) setPinned(undefined)
          }}>
          <div className={styles.slide} ref={slide} data-direction={direction} key={current}>
            {pollError && <Glass title=""><p role="status" className={base.error}>{pollError}</p>
              {!progress && <div className={styles.readyActions}><button className={base.secondary} onClick={onRetry}>Consultar de nuevo</button>
                <button className={base.textButton} onClick={onReset}>Volver al inicio</button></div>}
            </Glass>}
            {failure && <Glass title="Investigación interrumpida">
              <p role="alert" className={base.error}>{failure}</p><button className={base.secondary} onClick={onReset}>Volver al inicio</button>
            </Glass>}
            {budget && <Glass title="Alcanzamos la capacidad de hoy">
              <p>Puedes dejar tu correo para un posible seguimiento.</p><LeadForm slug={slug} mode="capacity" />
            </Glass>}
            {!failure && !budget && waiting && !pollError && <Glass title="Investigando"><p>Estamos consultando las páginas públicas de tu sitio.</p></Glass>}
            {current === 1 && first && <Pages findings={first} count={progress?.sourceCount ?? 0} />}
            {current === 2 && first && <Identity findings={first} />}
            {current === 3 && progress && <Questions slug={slug} questions={progress.questions} received={progress.answersReceived || saved}
              open={active && questionsOpen} fixture={fixture} answers={answers} onChange={setAnswers} onSaved={() => setSaved(true)} />}
            {current >= 4 && current <= 7 && <LiveCards scene={current} live={progress?.live} sources={progress?.liveSources ?? []} />}
            {current === 8 && progress && <Ready progress={progress} slug={slug} offer={offer} fixture={fixture} />}
          </div>
        </div>
      </div>
    </div>
    <footer className={styles.controls}>
      <nav aria-label="Escenas de la investigación">
        <button className={styles.arrow} type="button" aria-label="Escena anterior" disabled={!adjacentScene(scenes, current, -1)} onClick={() => step(-1)}>←</button>
        <ol className={styles.sceneNumbers}>{sceneTitles.map((title, index) => {
          const scene = (index + 1) as Scene
          const known = scenes.includes(scene) && !(scene === 1 && waiting)
          return <li key={title}><button type="button" disabled={!scenes.includes(scene)} onClick={() => move(scene)}
            aria-current={current === scene ? "step" : undefined}
            aria-label={`${scene}. ${title}${known ? "" : ", Investigando"}`}
            title={known ? title : `${title} · Investigando`}>{scene}</button></li>
        })}</ol>
        <div className={styles.mobileProgress} aria-hidden="true">
          <span>{current} / {sceneTitles.length}</span>
          <span className={styles.progressDots}>{sceneTitles.map((title, index) => {
            const scene = (index + 1) as Scene
            return <i key={title} data-status={scene === current ? "current" : scenes.includes(scene) ? "available" : "pending"} />
          })}</span>
        </div>
        <button className={styles.arrow} type="button" aria-label="Escena siguiente" disabled={!adjacentScene(scenes, current, 1)} onClick={() => step(1)}>→</button>
      </nav>
      {current < latest ? <button className={styles.update} onClick={() => move(latest)}>En vivo <span aria-hidden="true">↗</span></button>
        : <p className={styles.desktopStatus}>{active ? <>Investigando{runningStage && ` · ${stageLabels[runningStage.name]}`}</>
          : progress?.status === "completed" ? "Informe listo" : "Investigación cerrada"}</p>}
    </footer>
    <p aria-live="polite" aria-atomic="true" className={styles.srOnly}>
      {current < latest ? `Escena ${current} de 8. ${sceneTitles[current - 1]}. Hay hallazgos nuevos: ${latestTitle}`
        : `Escena ${current} de 8. ${sceneTitles[current - 1]}`}
    </p>
  </main>
}
