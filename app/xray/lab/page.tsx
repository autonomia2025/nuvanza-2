import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { sourceNumbers } from "../../../lib/xray/report-model"
import { SourceLink } from "../_components/shared"
import { stageLabels } from "../_components/client-api"
import { LabEffects, SceneNavigation } from "./lab-controls"
import { directions, labRun, type Direction, type LabRun } from "./lab-data"
import { Arrow, CitedClaim, Evidence } from "./lab-evidence"
import { LabReport } from "./lab-report"
import styles from "./lab.module.css"

export const metadata: Metadata = {
  title: "Laboratorio X-Ray · Nuvanza",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

const headlines = {
  "1": ["Leyendo", "tu sitio."],
  "2": ["Tu", "competencia."],
  "3": ["Tu informe", "está listo."],
} as const

function Sculpture({ direction }: { direction: Direction }) {
  return <div className={styles.art} aria-hidden="true">
    {direction === "a" ? <picture>
      <source media="(max-width: 680px)" srcSet="/assets/img/hero-mobile.webp" />
      <img alt="" src="/assets/img/hero-desktop.webp" width="2560" height="1098" fetchPriority="high" />
    </picture> : <img alt="" src="/assets/img/pieza-inteligencia.webp" width="1280" height="1600" fetchPriority="high" />}
    <div className={styles.optics}>
      <i className={styles.reflection} />
      <svg className={styles.register} viewBox="0 0 180 180" fill="none">
        <path d="M1 15V1h14m150 0h14v14m0 150v14h-14m-150 0H1v-14M85 90h10m-5-5v10" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  </div>
}

function SiteFinding({ run }: { run: LabRun }) {
  const { firstSource, sources, sourceCount } = run
  const numbers = sourceNumbers(run.report.sources)
  return <div className={styles.findings}>
    <div className={styles.findingHead}><h2>Primera fuente del sitio</h2><span className={styles.review}>En revisión</span></div>
    <div className={styles.siteRecord}>
      <SourceLink source={firstSource}>{firstSource.title}</SourceLink>
      <Evidence kind="observed" sources={sources} numbers={numbers} ids={[firstSource.id]} />
    </div>
    <p className={styles.findingFoot}>{sourceCount} {sourceCount === 1 ? "fuente consultada" : "fuentes consultadas"}</p>
  </div>
}

function CompetitorFindings({ run }: { run: LabRun }) {
  const { competitors, firstFindings, sources, sourceCount } = run
  const numbers = sourceNumbers(run.report.sources)
  return <div className={`${styles.findings} ${styles.competitorFindings}`}>
    <div className={styles.findingHead}><h2>{competitors.length} competidores identificados</h2><span className={styles.review}>En revisión</span></div>
    <ul className={styles.competitors}>
      {competitors.map(({ id, name, url }) => <li key={id}>
        <strong>{name}</strong>
        <Evidence kind="observed" ids={sources.filter((source) => source.url === url).map((source) => source.id)} sources={sources} numbers={numbers} />
      </li>)}
    </ul>
    <div className={styles.findingFoot}><span>{sourceCount} fuentes consultadas</span>
      {firstFindings && <details className={styles.firstFindings}>
        <summary>Hallazgos del sitio</summary>
        <CitedClaim claim={firstFindings.business.summary} sources={firstFindings.sources} numbers={numbers} />
        {firstFindings.technology.length > 0 && <ul>
          {firstFindings.technology.map(({ name, category, sourceIds, evidence }) => <li key={name}>
            <p><strong>{name}</strong> · {category}</p>
            <Evidence kind="observed" ids={sourceIds} sources={firstFindings.sources} numbers={numbers} />
            <p className={styles.rationale}>Firma en {evidence.location === "html" ? "el HTML" : "los encabezados"}: <code>{evidence.pattern}</code></p>
          </li>)}
        </ul>}
      </details>}
    </div>
  </div>
}

function Slide({ direction, run }: { direction: Direction; run: LabRun }) {
  const { scene, domain, runningStage } = run
  return <section className={styles.slide} data-scene={scene} data-lab-stage aria-labelledby="escena">
    <Sculpture direction={direction} />
    <div className={styles.stageHeader}>
      <span className={styles.domain}><span className={styles.domainMark} aria-hidden="true" />{domain}</span>
      <div className={styles.stageStatus}>
        <span className={styles.stateDot} aria-hidden="true" />
        <span>{scene === "2" ? "Competencia completada" : scene === "1" ? "Lectura en curso" : "Investigación completa"}</span>
      </div>
    </div>
    <div className={styles.sceneCopy}>
      <h1 id="escena">{headlines[scene][0]} <span>{headlines[scene][1]}</span></h1>
      {scene === "1" && <p>Estamos leyendo las páginas públicas para entender qué ofrece tu empresa.</p>}
      {scene === "2" && <p>Encontramos empresas que ofrecen soluciones similares a las de {run.report.business.name.text}.</p>}
      {scene === "3" && <p>Revisa qué encontramos, compara las oportunidades y explora las propuestas en una demostración.</p>}
      {runningStage && <div className={styles.elapsed}>
        {scene === "2" && <span>{stageLabels[runningStage]} · En curso</span>}
        <span><strong>{run.elapsed}</strong> desde la primera fuente</span>
      </div>}
    </div>
    {scene === "1" && <SiteFinding run={run} />}
    {scene === "2" && <CompetitorFindings run={run} />}
    {scene === "3" && <div className={styles.sceneActions}>
      <a className={styles.primary} href="#informe">Ver el informe <Arrow direction="down" /></a>
      <a className={styles.secondary} href="/xray/r/demo#demostracion">Ver demostraciones <Arrow direction="out" /></a>
    </div>}
  </section>
}

export default async function XrayLabPage({ searchParams }: { searchParams: Promise<{ d?: string | string[]; s?: string | string[] }> }) {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV || process.env.XRAY_FIXTURE !== "1") notFound()

  const { d, s } = await searchParams
  const direction = d === "b" ? "b" : "a"
  const run = labRun(s === "2" || s === "3" ? s : "1")
  const { scene } = run
  const navigation = <SceneNavigation direction={direction} selected={scene} />

  return <main className={styles.lab} data-lab data-direction={direction} lang="es-CL">
    <div className={styles.frame}>
      <header className={styles.masthead}>
        <div className={styles.brand}>
          <img src={`/assets/logo${direction === "a" ? "-light" : ""}.png`} alt="Nuvanza" width="1319" height="279" />
          <span>X-Ray <span className={styles.labLabel}>Laboratorio</span></span>
        </div>
        <nav className={styles.variants} aria-label="Direcciones visuales">
          {(["a", "b"] as const).map((variant) => <Link prefetch={false} key={variant} href={`/xray/lab?d=${variant}&s=${scene}`}
            aria-current={direction === variant ? "page" : undefined}>
            <strong aria-hidden="true">{variant.toUpperCase()}</strong><span>{directions[variant]}</span>
          </Link>)}
        </nav>
      </header>
      {direction === "b" && navigation}
      <Slide direction={direction} run={run} />
      {direction === "a" && navigation}
      <LabEffects announcement={headlines[scene].join(" ")} direction={direction} />
      {scene === "3" && <LabReport direction={direction} run={run} />}
    </div>
  </main>
}
