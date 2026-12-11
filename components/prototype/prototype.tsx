"use client"

import { useEffect, useId, useRef, useState } from "react"
import { PrototypeConfigSchema } from "../../lib/xray/schemas"
import { scenarioOpportunityIds } from "./model"
import { ModuleView } from "./modules"
import styles from "./prototype.module.css"

type Target = { id: string; anchor: string; title: string }

export function Prototype({ config, targets, onClose, onJump }: {
  config: unknown; targets: Target[]; onClose: () => void; onJump: (anchor: string) => void
}) {
  const checked = PrototypeConfigSchema.safeParse(config)
  return checked.success
    ? <PrototypeShell config={checked.data} targets={targets} onClose={onClose} onJump={onJump} />
    : null
}

function PrototypeShell({ config, targets, onClose, onJump }: {
  config: ReturnType<typeof PrototypeConfigSchema.parse>; targets: Target[];
  onClose: () => void; onJump: (anchor: string) => void
}) {
  const [scenarioIndex, setScenario] = useState(0)
  const [stepIndex, setStep] = useState(0)
  const [selectedModule, setSelectedModule] = useState<string>()
  const [playing, setPlaying] = useState(false)
  const scenario = config.scenarios[scenarioIndex]
  const step = scenario.steps[stepIndex]
  const atEnd = stepIndex === scenario.steps.length - 1
  const active = config.modules.find(({ id }) => id === (selectedModule ?? step.moduleId)) ?? config.modules[0]
  const label = (id: string, type: string, title: string) => config.terminology[id] ?? config.terminology[type] ?? title
  const opportunities = scenarioOpportunityIds(config, scenario)
  const scenarioId = useId()
  const activeNav = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!playing || atEnd) return
    const timer = setTimeout(() => {
      setStep(stepIndex + 1)
      if (stepIndex + 1 === scenario.steps.length - 1) setPlaying(false)
    }, 4500)
    return () => clearTimeout(timer)
  }, [playing, stepIndex, atEnd, scenario.steps.length])

  useEffect(() => {
    const item = activeNav.current
    const nav = item?.parentElement
    if (!item || !nav || nav.scrollWidth <= nav.clientWidth) return
    nav.scrollTo({ left: item.offsetLeft - nav.offsetLeft })
  }, [active.id])

  function chooseStep(index: number) {
    setPlaying(false)
    setSelectedModule(undefined)
    setStep(index)
  }

  return (
    <section className={styles.shell} data-accent={config.company.accent} aria-label="Demostración conceptual">
      <p className={styles.ribbon}>Demostración conceptual · datos simulados · no es un producto terminado ni una solución validada</p>
      <header className={styles.header}>
        <strong>{config.company.name}</strong>
        <button className={styles.control} onClick={onClose}>Cerrar <span aria-hidden="true">×</span></button>
      </header>
      <div className={styles.workspace}>
        <nav className={styles.nav} aria-label="Módulos de la demostración">
          {config.nav.map(({ label: title, moduleId }, index) => {
            const item = config.modules.find(({ id }) => id === moduleId)!
            return <button key={index} type="button" className={styles.moduleButton}
              ref={active.id === moduleId ? activeNav : undefined} aria-pressed={active.id === moduleId}
              onClick={() => { setSelectedModule(moduleId); setPlaying(false) }}>{label(moduleId, item.type, title)}</button>
          })}
        </nav>
        <div className={styles.module}>
          <h3>{label(active.id, active.type, active.title)}</h3>
          <ModuleView module={active} terminology={config.terminology} />
        </div>
      </div>
      <div className={styles.player}>
        <div className={styles.playerContext}>
          <label htmlFor={scenarioId}>Escenario</label>
          <select id={scenarioId} value={scenarioIndex} onChange={(event) => { setScenario(Number(event.target.value)); chooseStep(0) }}>
            {config.scenarios.map(({ id, title }, index) => <option value={index} key={id}>{title}</option>)}
          </select>
          <p className={styles.addresses}>
            {scenario.opportunityIds ? "Oportunidad que aborda" : "Oportunidades de la demostración"}
            {targets.filter(({ id }) => opportunities.includes(id)).map(({ id, title, anchor }) =>
              <a href={`#${anchor}`} key={id} onClick={(event) => { event.preventDefault(); onJump(anchor) }}>{title} ↗</a>)}
          </p>
        </div>
        <div className={styles.playerStep}>
          <div aria-live="polite" aria-atomic="true">
            <p className={styles.stepNumber}>Paso {stepIndex + 1} de {scenario.steps.length}</p>
            <p>{step.instruction}</p>
          </div>
          <div className={styles.buttons}>
            <button className={styles.control} onClick={() => chooseStep(stepIndex - 1)} disabled={stepIndex === 0}>← Anterior</button>
            <button className={styles.control} onClick={() => chooseStep(stepIndex + 1)} disabled={atEnd}>Siguiente →</button>
            {scenario.steps.length > 1 && <button className={styles.control} aria-pressed={playing} onClick={() => {
              if (atEnd) setStep(0)
              setSelectedModule(undefined)
              setPlaying(!playing)
            }}>{playing ? "Pausar" : "Reproducir"}</button>}
          </div>
        </div>
      </div>
    </section>
  )
}
