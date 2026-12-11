"use client"

import Link from "next/link"
import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import type { Direction, Scene } from "./lab-data"
import styles from "./lab.module.css"

const scenes = [["1", "Tu sitio"], ["2", "Competencia"], ["3", "Informe listo"]] as const
let supportsWebGL: boolean | undefined

export function SceneNavigation({ direction, selected }: { direction: Direction; selected: Scene }) {
  function moveFocus(event: KeyboardEvent<HTMLElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || !(event.target instanceof HTMLAnchorElement)) return
    const links = Array.from(event.currentTarget.querySelectorAll("a"))
    const current = links.indexOf(event.target)
    const offset = event.key === "ArrowRight" ? 1 : -1
    const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : (current + offset + links.length) % links.length
    event.preventDefault()
    links[next]?.focus()
  }

  return <nav className={styles.scenes} aria-label="Escenas del laboratorio" onKeyDown={moveFocus}>
    {scenes.map(([scene, label]) => <Link key={scene} prefetch={false} href={`/xray/lab?d=${direction}&s=${scene}`}
      aria-current={scene === selected ? "step" : undefined}>
      <span className={styles.sceneNumber} aria-hidden="true">0{scene}</span><span>{label}</span>
    </Link>)}
  </nav>
}

export function LabEffects({ announcement, direction }: { announcement: string; direction: Direction }) {
  const statusRef = useRef<HTMLParagraphElement>(null)
  const previous = useRef(announcement)
  const [status, setStatus] = useState("")

  useEffect(() => {
    if (previous.current === announcement) return
    previous.current = announcement
    setStatus(announcement)
  }, [announcement])

  useEffect(() => {
    const lab = statusRef.current?.closest("[data-lab]")
    const stage = lab?.querySelector<HTMLElement>("[data-lab-stage]")
    if (!lab || !stage) return

    function openOpportunity() {
      const anchor = window.location.hash.slice(1)
      if (!anchor.startsWith("oportunidad-")) return
      const details = document.getElementById(anchor)
      if (!(details instanceof HTMLDetailsElement)) return
      details.open = true
      details.querySelector("summary")?.focus({ preventScroll: true })
    }
    openOpportunity()
    window.addEventListener("hashchange", openOpportunity)
    function reopenOpportunity(event: Event) {
      if (!(event instanceof MouseEvent) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#oportunidad-"]')
      if (link && link.hash === window.location.hash) openOpportunity()
    }
    lab.addEventListener("click", reopenOpportunity)

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    let inView = true
    const syncMotion = () => {
      if (!preference.matches && supportsWebGL === undefined) {
        try {
          const graphics = document.createElement("canvas").getContext("webgl")
          supportsWebGL = Boolean(graphics)
          graphics?.getExtension("WEBGL_lose_context")?.loseContext()
        } catch {
          supportsWebGL = false
        }
      }
      stage.toggleAttribute("data-glass-motion", Boolean(supportsWebGL) && !preference.matches)
      stage.toggleAttribute("data-motion-paused", document.hidden || !inView)
    }

    syncMotion()
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      syncMotion()
    })
    observer.observe(stage)
    document.addEventListener("visibilitychange", syncMotion)
    preference.addEventListener("change", syncMotion)
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", syncMotion)
      preference.removeEventListener("change", syncMotion)
      window.removeEventListener("hashchange", openOpportunity)
      lab.removeEventListener("click", reopenOpportunity)
    }
  }, [announcement, direction])

  return <p ref={statusRef} className={styles.visuallyHidden} aria-live="polite" aria-atomic="true">{status}</p>
}
