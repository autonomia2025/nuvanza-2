"use client"

import { useId, useState, type FormEvent } from "react"
import { errorMessage, post } from "./client-api"
import styles from "../xray.module.css"
import { privacyPolicyLink, reportEmailOffer } from "./offer-copy"

export function LeadForm({ slug, capacityUrl, mode, disabled = false, reportAnchor = "" }: {
  slug?: string; capacityUrl?: string; mode: "unlock" | "contact" | "capacity" | "report_email"; disabled?: boolean; reportAnchor?: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const consentId = useId()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get("name") ?? "").trim()
    const role = String(form.get("role") ?? "").trim()
    setBusy(true)
    setError("")
    try {
      await post(slug ? `/api/xray/runs/${encodeURIComponent(slug)}/lead` : "/api/xray/runs/capacity/lead", {
        email: String(form.get("email")).trim(),
        consent: form.get("consent") === "on",
        ...(name && { name }), ...(role && { role }),
        ...((mode === "contact" || mode === "report_email") && { intent: mode }),
        ...(mode === "capacity" && slug && { intent: "capacity" }),
        ...(capacityUrl && { url: capacityUrl }),
      })
      if (mode === "unlock") window.location.assign(`/xray/r/${encodeURIComponent(slug ?? "")}${reportAnchor}`)
      else setSaved(true)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (saved) return <p role="status" className={styles.formSuccess}>{mode === "contact"
    ? "Solicitud registrada. El equipo de Nuvanza te responderá al correo indicado."
    : mode === "report_email" ? reportEmailOffer.success : "Tu correo quedó registrado para un posible seguimiento."}</p>

  return (
    <form onSubmit={submit} className={styles.leadForm}>
      <fieldset disabled={busy || disabled}>
        <label>Correo profesional<input type="email" name="email" autoComplete="email" maxLength={254} placeholder="nombre@tuempresa.cl" required /></label>
        {mode !== "capacity" && <div className={styles.formPair}>
          <label>Nombre <span>opcional</span><input name="name" autoComplete="name" maxLength={100} /></label>
          {mode !== "report_email" && <label>Cargo <span>opcional</span><input name="role" autoComplete="organization-title" maxLength={100} /></label>}
        </div>}
        <div className={styles.consent}>
          <input id={consentId} type="checkbox" name="consent" required />
          <div>
            <label htmlFor={consentId}>
              {mode === "report_email" ? reportEmailOffer.consent : "Autorizo a Nuvanza a guardar mis datos y contactarme sobre esta investigación."}
            </label>{" "}
            <a href={privacyPolicyLink.href}>{privacyPolicyLink.label}</a>
          </div>
        </div>
        {mode !== "report_email" && <p className={styles.muted}>Nuvanza usa estos datos para gestionar tu investigación y su seguimiento.</p>}
        <button className={styles.button} type="submit">
          {busy ? "Guardando…" : mode === "unlock" ? "Abrir mi informe →" : mode === "contact" ? "Solicitar contacto →"
            : mode === "report_email" ? reportEmailOffer.submit : "Registrar mi correo →"}
        </button>
      </fieldset>
      {disabled && <p className={styles.muted}>Formulario deshabilitado en la vista de revisión local.</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </form>
  )
}
