"use client"

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { reportSections, sectionForAnchor, type ReportSectionId } from "../../../lib/xray/report-model"
import { event } from "./client-api"
import base from "../xray.module.css"
import styles from "./report.module.css"

export function BookingLink({ slug, url, fallback = "#sesion-estrategica", className = "", secondary = false, children }: {
  slug: string; url?: string; fallback?: string; className?: string; secondary?: boolean; children?: ReactNode
}) {
  return <a className={`${secondary ? base.secondary : base.button} ${className}`} href={url ?? fallback}
    target={url ? "_blank" : undefined} rel={url ? "noopener noreferrer" : undefined}
    onClick={() => {
      event(slug, "booking_clicked")
      if (!url && fallback.startsWith("#")) {
        const form = document.getElementById(fallback.slice(1))
        if (form instanceof HTMLDetailsElement) {
          form.open = true
          form.querySelector("summary")?.focus({ preventScroll: true })
        }
      }
    }}>{children ?? <>Agendar una sesión estratégica sin costo <span aria-hidden="true">↗</span></>}</a>
}

export function ShareButton({ slug }: { slug: string }) {
  const [status, setStatus] = useState("")
  const [manualLink, setManualLink] = useState("")
  async function share() {
    const link = new URL(window.location.pathname, window.location.origin).href
    try {
      await navigator.clipboard.writeText(link)
      setStatus("Enlace privado copiado.")
      setManualLink("")
      event(slug, "shared")
    } catch {
      setStatus("Selecciona y copia el enlace privado.")
      setManualLink(link)
    }
  }
  return <div className={styles.share}>
    <button type="button" className={base.secondary} onClick={() => void share()}>Copiar enlace privado
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="6" y="6" width="10" height="11" rx="1" /><path d="M13 3H4a1 1 0 0 0-1 1v10" />
      </svg>
    </button>
    <span className={base.muted} role="status">{status}</span>
    {manualLink && <input aria-label="Enlace privado" value={manualLink} readOnly onFocus={(event) => event.currentTarget.select()} />}
  </div>
}

export function ReportShell({ slug, sections }: {
  slug: string; sections: Record<ReportSectionId, ReactNode>
}) {
  const [anchor, setAnchor] = useState("")
  const active = sectionForAnchor(anchor)
  const activeLink = useRef<HTMLAnchorElement>(null)
  const tracked = useRef(false)

  useEffect(() => {
    if (!tracked.current) {
      event(slug, "report_opened")
      tracked.current = true
    }
    function sync() {
      const hash = window.location.hash.slice(1)
      if (hash === "sesion-estrategica" || hash === "solicitar-sesion") return
      setAnchor(hash)
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [slug])

  useEffect(() => {
    const item = activeLink.current
    const nav = item?.parentElement
    if (item && nav && nav.scrollWidth > nav.clientWidth) {
      const left = item.offsetLeft - nav.offsetLeft
      if (left < nav.scrollLeft || left + item.offsetWidth > nav.scrollLeft + nav.clientWidth) {
        nav.scrollTo({ left: left - 12 })
      }
    }
    if (!anchor) return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(anchor)
      if (!target || target.closest("[hidden]")) return
      if (target instanceof HTMLDetailsElement) target.open = true
      const disclosure = target.closest("details")
      if (disclosure) disclosure.open = true
      target.scrollIntoView({ block: "start" })
      const focus = target.hasAttribute("tabindex") ? target : target.querySelector<HTMLElement>("summary, h2")
      focus?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [active, anchor])

  function navigate(event: MouseEvent<HTMLElement>) {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const id = link.getAttribute("href")?.slice(1) ?? ""
    if (!document.getElementById(id)) return
    if (id === "sesion-estrategica") {
      event.preventDefault()
      const conversion = document.getElementById(id)
      conversion?.scrollIntoView({ block: "start" })
      conversion?.focus({ preventScroll: true })
      return
    }
    event.preventDefault()
    if (id === anchor) {
      const target = document.getElementById(id)
      if (target instanceof HTMLDetailsElement) target.open = true
      target?.scrollIntoView()
      target?.querySelector("summary")?.focus({ preventScroll: true })
    }
    else window.location.hash = id
  }

  return <div onClick={navigate}>
    <div className={styles.navShell}>
      <nav className={`${base.wrap} ${styles.nav}`} aria-label="Secciones del informe">
        {reportSections.map(([id, label]) => <a key={id} href={`#${id}`}
          ref={active === id ? activeLink : undefined} aria-current={active === id ? "location" : undefined}>{label}</a>)}
      </nav>
    </div>
    <div className={base.wrap}>
      {reportSections.map(([id, label]) => <section id={id} key={id} className={styles.section} hidden={active !== id} aria-label={label}>
        {sections[id]}
      </section>)}
    </div>
  </div>
}
