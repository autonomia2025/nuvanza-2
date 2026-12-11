"use client"

import { useEffect, useId, useState, type FormEvent } from "react"
import { errorMessage, post } from "./client-api"
import { privacyPolicyLink, reportEmailOffer } from "./offer-copy"
import { Turnstile } from "./turnstile"
import styles from "../xray.module.css"
import close from "./close.module.css"

type Delivery = "pending" | "sent" | "failed" | "unknown"

export function LeadForm({ slug, capacityUrl, mode, disabled = false, reportAnchor = "", siteKey, onSaved }: {
  slug?: string; capacityUrl?: string; mode: "unlock" | "contact" | "capacity" | "report_email"; disabled?: boolean;
  reportAnchor?: string; siteKey?: string; onSaved?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [savedEmail, setSavedEmail] = useState("")
  const [receipt, setReceipt] = useState<string>()
  const [delivery, setDelivery] = useState<Delivery>("pending")
  const [token, setToken] = useState("")
  const [challenge, setChallenge] = useState(0)
  const consentId = useId()
  const marketingId = useId()
  const reportEmail = mode === "report_email"
  const endpoint = slug ? `/api/xray/runs/${encodeURIComponent(slug)}/lead` : "/api/xray/runs/capacity/lead"

  useEffect(() => {
    if (!receipt) return
    const controller = new AbortController()
    const deadline = Date.now() + 55_000
    let timer: ReturnType<typeof setTimeout>

    async function check() {
      try {
        const response = await fetch(endpoint, {
          cache: "no-store", headers: { "x-plan-receipt": receipt! },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4_000)]),
        })
        if (response.ok) {
          const { status } = await response.json()
          if (status === "sent" || status === "failed") {
            setDelivery(status)
            return
          }
        }
      } catch {
        if (controller.signal.aborted) return
      }
      if (Date.now() < deadline) timer = setTimeout(check, 2_000)
      else setDelivery("unknown")
    }

    timer = setTimeout(check, 750)
    return () => { clearTimeout(timer); controller.abort() }
  }, [endpoint, receipt])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "").trim()
    const name = String(form.get("name") ?? "").trim()
    const role = String(form.get("role") ?? "").trim()
    setBusy(true)
    setError("")
    try {
      const result = await post<{ saved?: boolean; receipt?: string }>(endpoint, {
        email,
        consent: form.get("consent") === "on",
        ...(name && { name }), ...(role && { role }),
        ...((mode === "contact" || reportEmail) && { intent: mode }),
        ...(reportEmail && { marketingConsent: form.get("marketingConsent") === "on" }),
        ...(reportEmail && token && { turnstileToken: token }),
        ...(mode === "capacity" && slug && { intent: "capacity" }),
        ...(capacityUrl && { url: capacityUrl }),
      })
      if (mode === "unlock") window.location.assign(`/xray/r/${encodeURIComponent(slug ?? "")}${reportAnchor}`)
      else {
        setSavedEmail(email)
        onSaved?.()
        if (reportEmail) {
          setReceipt(result.receipt)
          if (!result.receipt) setDelivery("unknown")
        }
      }
    } catch (error) {
      setError(errorMessage(error))
      if (reportEmail && siteKey) {
        setToken("")
        setChallenge((value) => value + 1)
      }
    } finally {
      setBusy(false)
    }
  }

  if (savedEmail && reportEmail) return <div className={close.delivery}>
    <p role="status">{delivery === "sent" ? reportEmailOffer.success(savedEmail)
      : delivery === "pending" ? "Registramos tu solicitud. Estamos enviando el correo."
        : delivery === "failed" ? "Registramos tu solicitud. El envío por correo no pudo completarse."
          : "Tu solicitud para este correo está registrada."}</p>
    {slug && <a className={close.download} href={`/xray/r/${encodeURIComponent(slug)}/plan`}>Descargar el plan ahora</a>}
  </div>

  if (savedEmail) return <p role="status" className={styles.formSuccess}>{mode === "contact"
    ? "Solicitud registrada. El equipo de Nuvanza te responderá al correo indicado."
    : "Tu correo quedó registrado para un posible seguimiento."}</p>

  return (
    <form onSubmit={submit} className={`${styles.leadForm} ${reportEmail ? close.emailForm : ""}`}>
      <fieldset disabled={busy || disabled}>
        <label>{reportEmail ? "Correo electrónico" : "Correo profesional"}<input type="email" name="email" autoComplete="email"
          maxLength={254} placeholder="nombre@tuempresa.cl" required /></label>
        {mode !== "capacity" && <div className={reportEmail ? close.emailName : styles.formPair}>
          <label>Nombre <span>opcional</span><input name="name" autoComplete="name" maxLength={100} /></label>
          {!reportEmail && <label>Cargo <span>opcional</span><input name="role" autoComplete="organization-title" maxLength={100} /></label>}
        </div>}
        <div className={styles.consent}>
          <input id={consentId} type="checkbox" name="consent" required />
          <div>
            <label htmlFor={consentId}>
              {reportEmail ? reportEmailOffer.consent : "Autorizo a Nuvanza a guardar mis datos y contactarme sobre esta investigación."}
            </label>{" "}
            <a href={privacyPolicyLink.href}>{privacyPolicyLink.label}</a>
          </div>
        </div>
        {reportEmail && <div className={`${styles.consent} ${close.marketing}`}>
          <input id={marketingId} type="checkbox" name="marketingConsent" />
          <label htmlFor={marketingId}>{reportEmailOffer.marketing}</label>
        </div>}
        {reportEmail && siteKey && !disabled && <Turnstile key={challenge} siteKey={siteKey} onToken={setToken} />}
        {!reportEmail && <p className={styles.muted}>Nuvanza usa estos datos para gestionar tu investigación y su seguimiento.</p>}
        <button className={styles.button} type="submit" disabled={reportEmail && Boolean(siteKey) && !token}>
          {busy ? "Guardando…" : mode === "unlock" ? "Abrir mi informe →" : mode === "contact" ? "Solicitar contacto →"
            : reportEmail ? reportEmailOffer.submit : "Registrar mi correo →"}
        </button>
      </fieldset>
      {disabled && <p className={styles.muted}>Formulario deshabilitado en la vista de revisión local.</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </form>
  )
}
