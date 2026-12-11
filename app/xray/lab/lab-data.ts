import fixture from "../../../lib/xray/fixtures/real-run-nuvanza.json"
import { liveFindings } from "../../../lib/xray/live-findings"
import { ReportSchema, StageNameSchema, type StageName } from "../../../lib/xray/schemas"
import type { Stage } from "../../../lib/xray/store"

export const directions = { a: "Laboratorio líquido", b: "Cristal editorial" } as const
export type Direction = keyof typeof directions
export type Scene = "1" | "2" | "3"

// Dato de laboratorio fijado para el cierre. En un run, se redondea (completedAt - createdAt) / 1_000.
const LAB_DURATION_SECONDS = 140

// El fixture contiene el informe final y las fechas de las fuentes, sin historial de etapas.
// Estos cortes de laboratorio reconstruyen estados para el selector. No se reproducen con un reloj.
const checkpoints: Record<Scene, { done: StageName[]; running: StageName[] }> = {
  "1": { done: ["validate"], running: ["fetch_site"] },
  "2": { done: ["validate", "fetch_site", "business", "competitive", "technology"], running: ["industry"] },
  "3": { done: [...StageNameSchema.options], running: [] },
}

function secondsLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`
}

export function labRun(checkpoint: Scene) {
  const report = ReportSchema.parse(fixture)
  const siteSources = report.sources.filter(({ origin }) => origin === "site_fetch")
    .sort((left, right) => Date.parse(left.retrievedAt) - Date.parse(right.retrievedAt))
  const firstSource = siteSources[0]
  if (!firstSource) throw new Error("El fixture de X-Ray requiere una fuente del sitio.")

  const { done, running } = checkpoints[checkpoint]
  const stages: Stage[] = StageNameSchema.options.map((name) => ({
    name,
    status: done.includes(name) ? "done" : running.includes(name) ? "running" : "pending",
    costUsd: 0,
    attempts: 0,
    searches: 0,
    tools: [],
    ...(name === "competitive" && done.includes(name) && {
      output: { competitors: report.competitors, capabilityMatrix: report.capabilityMatrix },
    }),
  }))
  const stageDone = (name: StageName) => stages.some((stage) => stage.name === name && stage.status === "done")
  const scene: Scene = stageDone("compose") ? "3" : stageDone("competitive") ? "2" : "1"
  const competitors = liveFindings(stages, report.sources).competitors
  const searchSources = report.sources.filter(({ url }) => competitors.some((competitor) => competitor.url === url))
  const cutoff = Math.max(Date.parse(firstSource.retrievedAt), ...searchSources.map(({ retrievedAt }) => Date.parse(retrievedAt)))
  const sources = scene === "3" ? report.sources : report.sources.filter(({ retrievedAt }) => Date.parse(retrievedAt) <= cutoff)
  const sourceCount = sources.length
  // El reloj de cada corte mide el intervalo respaldado por las fechas de las fuentes.
  const elapsed = secondsLabel(Math.round((cutoff - Date.parse(firstSource.retrievedAt)) / 1_000))
  return {
    scene, report, firstSource, sources, sourceCount, competitors, elapsed,
    domain: new URL(firstSource.url).hostname.replace(/^www\./, ""),
    runningStage: stages.find(({ status }) => status === "running")?.name,
    firstFindings: stageDone("business") ? {
      business: report.business,
      technology: stageDone("technology") ? report.technology : [],
      sources: siteSources,
    } : null,
    duration: secondsLabel(LAB_DURATION_SECONDS),
  }
}

export type LabRun = ReturnType<typeof labRun>
