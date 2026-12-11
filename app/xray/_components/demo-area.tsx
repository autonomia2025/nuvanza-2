"use client"

import { useEffect, useRef, useState } from "react"
import { Prototype } from "../../../components/prototype/prototype"
import type { PrototypeConfig } from "../../../lib/xray/schemas"
import { event } from "./client-api"
import base from "../xray.module.css"
import styles from "./report.module.css"

export function DemoArea({ slug, config, targets }: {
  slug: string; config: PrototypeConfig; targets: { id: string; anchor: string; title: string }[]
}) {
  const [mode, setMode] = useState<"embedded" | "fullscreen">()
  const dialog = useRef<HTMLDialogElement>(null)
  const launch = useRef<HTMLButtonElement>(null)
  const embedded = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mode === "embedded") embedded.current?.focus()
    if (mode !== "fullscreen") return
    const element = dialog.current
    const previousOverflow = document.body.style.overflow
    element?.showModal()
    document.body.style.overflow = "hidden"
    return () => {
      element?.close()
      document.body.style.overflow = previousOverflow
    }
  }, [mode])

  function open() {
    event(slug, "demo_opened")
    setMode(window.matchMedia("(max-width: 760px)").matches ? "fullscreen" : "embedded")
  }

  function close(restoreFocus = true) {
    setMode(undefined)
    if (restoreFocus) requestAnimationFrame(() => launch.current?.focus())
  }

  function jump(anchor: string) {
    close(false)
    window.location.hash = anchor
  }

  const prototype = mode && <Prototype config={config} targets={targets} onClose={() => close()} onJump={jump} />

  return <section className={styles.demoArea} id="demostracion" tabIndex={-1} aria-labelledby="demo-heading">
    <div className={`${base.glass} ${styles.demoIntro}`}>
      <div><h3 id="demo-heading">Demostración conceptual</h3><p>Recorre escenarios guiados con datos simulados para explorar cómo se vería la propuesta.</p></div>
      <button ref={launch} className={base.button} disabled={Boolean(mode)} onClick={open}>Abrir demostración →</button>
    </div>
    {mode === "embedded" && <div className={styles.embedded} tabIndex={-1} ref={embedded}>{prototype}</div>}
    {mode === "fullscreen" && <dialog ref={dialog} className={styles.demoDialog} aria-label="Demostración conceptual"
      onCancel={(event) => { event.preventDefault(); close() }}>{prototype}</dialog>}
  </section>
}
