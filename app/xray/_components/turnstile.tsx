"use client"

import { useEffect, useRef, useState } from "react"
import Script from "next/script"
import styles from "../xray.module.css"

type Widget = {
  render: (container: HTMLElement, options: Record<string, string | (() => void) | ((token: string) => void)>) => string
  remove: (id: string) => void
}

export function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!loaded || !container.current) return
    const { turnstile } = window as Window & { turnstile?: Widget }
    if (!turnstile) return
    const id = turnstile.render(container.current, {
      sitekey: siteKey, language: "es", size: "flexible", callback: onToken,
      "expired-callback": () => onToken(""), "error-callback": () => { onToken(""); setError(true) },
    })
    return () => turnstile.remove(id)
  }, [loaded, siteKey, onToken])
  return <div>
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setLoaded(true)} onError={() => setError(true)} />
    <div ref={container} />
    {error && <p className={styles.error} role="alert">No pudimos cargar la verificación. Recarga la página para intentarlo de nuevo.</p>}
  </div>
}
