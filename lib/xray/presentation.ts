import type { Report, RunStatus, StageName, StageStatus } from "./schemas"

export const sceneTitles = [
  "Leyendo tu sitio", "Quién eres", "Tu contexto", "Tu competencia",
  "Tu industria", "Dónde hay espacio", "Qué podríamos construir", "Tu informe está listo",
] as const

export type Scene = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export type SceneProgress = {
  status: RunStatus
  stages: readonly { name: StageName; status: StageStatus }[]
}

const sceneStages = [[2, "business"], [4, "competitive"], [5, "industry"],
  [6, "opportunities"], [7, "solutions"]] as const

export function unlockedScenes(progress?: SceneProgress): Scene[] {
  const done = new Set(progress?.stages.filter(({ status }) => status === "done").map(({ name }) => name))
  const technology = progress?.stages.find(({ name }) => name === "technology")?.status
  // Context follows the initial profile while the external research continues.
  const contextReady = (technology && technology !== "pending" && technology !== "running") ||
    done.has("competitive") || done.has("industry") || done.has("opportunities") || progress?.status === "completed"
  const scenes: Scene[] = [1]
  for (const [scene, stage] of sceneStages) {
    if (done.has(stage)) scenes.push(scene)
    if (scene === 2 && done.has(stage) && contextReady) scenes.push(3)
  }
  if (progress?.status === "completed") scenes.push(8)
  return scenes
}

export function latestScene(progress?: SceneProgress): Scene {
  return unlockedScenes(progress).at(-1) ?? 1
}

export function displayedScene(progress: SceneProgress | undefined, pinned?: Scene): Scene {
  return pinned && unlockedScenes(progress).includes(pinned) ? pinned : latestScene(progress)
}

export function adjacentScene(scenes: readonly Scene[], current: Scene, direction: -1 | 1) {
  const index = scenes.indexOf(current)
  return index < 0 ? undefined : scenes[index + direction]
}

export function secondsBetween(start?: string, end?: string | number) {
  const ms = (typeof end === "number" ? end : Date.parse(end ?? "")) - Date.parse(start ?? "")
  return Number.isFinite(ms) && ms >= 0 ? Math.floor(ms / 1000) : undefined
}

export function formatClock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  if (!minutes) return `${remainder} s`
  return remainder ? `${minutes} min ${remainder} s` : `${minutes} min`
}

export function reportCounts(report: Pick<Report, "sources" | "competitors" | "opportunities" | "solutions">) {
  return { sources: report.sources.length, competitors: report.competitors.length,
    opportunities: report.opportunities.length, solutions: report.solutions.length }
}

export function fixtureEnabled(env: Record<string, string | undefined>) {
  return env.NODE_ENV === "development" && !env.VERCEL && !env.VERCEL_ENV && env.XRAY_FIXTURE === "1"
}

export function emailOfferVisible(delivery: string | undefined, fixture = false) {
  return fixture || delivery === "1"
}

export function resolveBookingUrl(value?: string) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (url.protocol === "https:" || url.protocol === "http:") return url.href
  } catch { /* Use the contact form when no valid booking link is configured. */ }
}
