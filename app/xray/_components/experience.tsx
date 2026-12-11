"use client"

import { useEffect, useState, type FormEvent } from "react"
import { errorMessage, post, RequestError, type Progress } from "./client-api"
import { LeadForm } from "./lead-form"
import { inProgress, ProgressDeck, type CloseOffer } from "./progress"
import { Turnstile } from "./turnstile"
import base from "../xray.module.css"
import styles from "./experience.module.css"

type Recent = { reuse: string; canForce: boolean; ageDays: number }

function ScanFigure() {
  return <figure className={styles.scan} aria-hidden="true">
    <img src="/assets/img/pieza-inteligencia.webp" width="1280" height="1600" alt="" fetchPriority="high" />
    <div className={styles.scanSlice}><img src="/assets/img/pieza-inteligencia.webp" width="1280" height="1600" alt="" /></div>
    <div className={styles.scanLine} />
    <svg className={styles.reticle} viewBox="0 0 100 100" fill="none">
      <circle cx="50" cy="50" r="31" stroke="currentColor" strokeDasharray="1 4" />
      <path d="M14 23v-9h9m54 0h9v9m0 54v9h-9m-54 0h-9v-9m32-27h8m-4-4v8" stroke="currentColor" />
    </svg>
    <figcaption><span>Análisis empresarial</span><span>Fuentes públicas</span></figcaption>
  </figure>
}

export function Experience({ initialUrl, initialSlug, siteKey, offer }: {
  initialUrl: string; initialSlug: string; siteKey?: string; offer?: CloseOffer
}) {
  const [url, setUrl] = useState(initialUrl)
  const [slug, setSlug] = useState(initialSlug)
  const [progress, setProgress] = useState<Progress>()
  const [recent, setRecent] = useState<Recent>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RequestError>()
  const [pollError, setPollError] = useState<string>()
  const [retryCount, setRetryCount] = useState(0)
  const [token, setToken] = useState("")
  const [challenge, setChallenge] = useState(0)

  useEffect(() => {
    if (!slug) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let etag = ""
    let delay = 1500
    let unchanged = 0
    async function poll() {
      try {
        const response = await fetch(`/api/xray/runs/${encodeURIComponent(slug)}`, {
          cache: "no-store", signal: controller.signal, headers: etag ? { "If-None-Match": etag } : undefined,
        })
        if (response.status === 404) {
          setPollError(new RequestError("not_found").message)
          return
        }
        if (response.status === 304) unchanged++
        else {
          if (!response.ok) throw new RequestError("unavailable")
          const data: Progress = await response.json()
          if (controller.signal.aborted) return
          setProgress(data)
          etag = response.headers.get("ETag") ?? ""
          unchanged = 0
          setPollError(undefined)
          if (!inProgress(data.status)) return
        }
        setPollError(undefined)
        delay = Math.min(4000, 1500 + unchanged * 500)
      } catch {
        if (controller.signal.aborted) return
        setPollError("Se interrumpió la conexión. Seguimos intentando consultar el estado.")
        delay = Math.min(4000, delay + 500)
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, delay)
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [slug, retryCount])

  function openRun(value: string) {
    window.history.replaceState(null, "", `/xray?run=${encodeURIComponent(value)}`)
    setProgress(undefined)
    setPollError(undefined)
    setError(undefined)
    setRecent(undefined)
    setSlug(value)
  }

  function reset() {
    const retryUrl = url || progress?.domain || ""
    setUrl(retryUrl)
    setSlug("")
    setProgress(undefined)
    setRecent(undefined)
    setError(undefined)
    setPollError(undefined)
    window.history.replaceState(null, "", retryUrl ? `/xray?url=${encodeURIComponent(retryUrl)}` : "/xray")
  }

  async function start(force = false) {
    setBusy(true)
    setError(undefined)
    try {
      const result = await post<{ slug: string } | Recent>("/api/xray/runs", {
        url: url.trim(), ...(force && { force: true }), ...(token && { turnstileToken: token }),
      })
      if ("reuse" in result) setRecent(result)
      else openRun(result.slug)
    } catch (error) {
      const issue = error instanceof RequestError ? error : new RequestError("unavailable")
      if (force && issue.code === "rate_limited") setRecent((value) => value && { ...value, canForce: false })
      setError(issue)
    } finally {
      setBusy(false)
      setToken("")
      setChallenge((value) => value + 1)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!url.trim()) { setError(new RequestError("invalid_url")); return }
    void start()
  }

  if (!slug) return (
    <main id="contenido" className={`${base.wrap} ${styles.entry}`}>
      <div className={styles.entryCopy}>
        <p className={base.eyebrow}><span /> Investigación empresarial con IA</p>
        <h1 className={base.title}>Mira tu empresa <em>con otros ojos.</em></h1>
        <p className={base.bodyLead}>Investigamos tu sitio, tu competencia y tu industria para encontrar oportunidades que puedas validar con tu equipo.</p>
        {!recent && <form className={styles.startForm} onSubmit={submit}>
          <label htmlFor="xray-url">Sitio web de tu empresa</label>
          <div className={styles.inputRow}>
            <input id="xray-url" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false}
              placeholder="tuempresa.cl" maxLength={2048} required value={url} onChange={(event) => { setUrl(event.target.value); setError(undefined) }}
              aria-invalid={Boolean(error && error.code !== "budget_unavailable")} aria-describedby={error ? "entry-error" : "entry-note"} />
            <button className={base.button} type="submit" disabled={busy || Boolean(siteKey && !token)}>{busy ? "Verificando…" : "Iniciar X-Ray →"}</button>
          </div>
          {siteKey && <Turnstile key={challenge} siteKey={siteKey} onToken={setToken} />}
          <p className={base.muted} id="entry-note">
            Gratis. Sin registro para empezar. Al iniciar aceptas los <a href="/terminos">términos</a> y la <a href="/privacidad">política de privacidad</a>.
          </p>
        </form>}
        {recent && <section className={styles.recent} aria-labelledby="recent-heading">
          <h2 id="recent-heading">{recent.ageDays === 0 ? "Investigamos este dominio hoy" : `Investigamos este dominio hace ${recent.ageDays} ${recent.ageDays === 1 ? "día" : "días"}`}</h2>
          <p>Abre una investigación que parte de los hallazgos públicos recientes.</p>
          {recent.canForce && siteKey && <Turnstile key={challenge} siteKey={siteKey} onToken={setToken} />}
          <div className={styles.actions}>
            <button className={base.button} onClick={() => openRun(recent.reuse)} disabled={busy}>Abrir investigación →</button>
            {recent.canForce && <button className={base.secondary} onClick={() => void start(true)} disabled={busy || Boolean(siteKey && !token)}>Iniciar una nueva</button>}
          </div>
          <button className={base.textButton} onClick={reset} disabled={busy}>Cambiar sitio web</button>
        </section>}
        {error && <p className={base.error} id="entry-error" role="alert">{error.message}</p>}
        {error?.code === "budget_unavailable" && <section className={styles.recent}>
          <p>Puedes dejar tu correo para un posible seguimiento.</p>
          <LeadForm mode="capacity" capacityUrl={url} />
        </section>}
      </div>
      <ScanFigure />
    </main>
  )

  return <ProgressDeck key={slug} slug={slug} progress={progress} offer={offer}
    privatePath={`/xray?run=${encodeURIComponent(slug)}`} pollError={pollError} onReset={reset}
    onRetry={() => setRetryCount((count) => count + 1)} />
}
