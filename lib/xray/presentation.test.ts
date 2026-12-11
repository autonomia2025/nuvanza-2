import { describe, expect, it } from "vitest"
import { adjacentScene, displayedScene, emailOfferVisible, fixtureEnabled, formatClock, formatDuration, latestScene,
  secondsBetween, unlockedScenes, type Scene, type SceneProgress } from "./presentation"
import { frameForScene, replayFrames } from "./review-fixture"
import type { StageName } from "./schemas"

function running(...done: StageName[]): SceneProgress {
  return { status: "running", stages: done.map((name) => ({ name, status: "done" })) }
}

describe("Presentación en vivo", () => {
  it("espera las etapas reales y abre el contexto mientras avanza la investigación", () => {
    expect(latestScene(undefined)).toBe(1)
    expect(unlockedScenes(running("fetch_site"))).toEqual([1])
    expect(latestScene(running("fetch_site", "business"))).toBe(2)
    expect(unlockedScenes(running("fetch_site", "business"))).toEqual([1, 2])
    expect(latestScene(running("fetch_site", "business", "technology"))).toBe(3)
    expect(latestScene(running("fetch_site", "business", "competitive", "industry", "opportunities"))).toBe(6)
    expect(latestScene(running("solutions", "compose"))).toBe(7)
    expect(latestScene({ ...running("solutions", "compose"), status: "completed" })).toBe(8)
  })

  it("salta etapas pendientes u omitidas y conserva la escena elegida al retroceder", () => {
    const progress: SceneProgress = { status: "running", stages: [
      { name: "business", status: "done" }, { name: "competitive", status: "running" },
      { name: "industry", status: "done" }, { name: "opportunities", status: "skipped" },
    ] }
    const available = unlockedScenes(progress)
    expect(available).toEqual([1, 2, 3, 5])
    expect(adjacentScene(available, 3, 1)).toBe(5)
    expect(adjacentScene(available, 5, -1)).toBe(3)
    expect(adjacentScene(available, 1, -1)).toBeUndefined()
    expect(adjacentScene(available, 5, 1)).toBeUndefined()
    expect(displayedScene(progress)).toBe(5)
    expect(displayedScene(progress, 2)).toBe(2)
    expect(displayedScene(progress, 6)).toBe(5)
    expect(displayedScene({ ...progress, status: "completed" }, 2)).toBe(2)
  })

  it("el replay cubre las ocho escenas y usa el mismo modelo de estados", () => {
    const frames = replayFrames(Date.parse("2026-12-11T00:00:00Z"))
    expect(frames[0].firstFindings).toBeNull()
    for (const scene of [1, 2, 3, 4, 5, 6, 7, 8] as Scene[]) {
      expect(latestScene(frames[frameForScene[scene]])).toBe(scene)
    }
    expect(frames[frameForScene[1]].firstFindings?.sources.length).toBeGreaterThan(0)
    expect(frames[frameForScene[3]].questions.length).toBeGreaterThan(0)
    expect(frames[frameForScene[4]].live.competitors.length).toBeGreaterThan(0)
    expect(frames[frameForScene[5]].liveSources.length).toBeGreaterThan(0)
    expect(frames[frameForScene[7]].live.solutions[0].previewSteps.length).toBeGreaterThan(0)
  })
})

describe("Duración y ofertas", () => {
  it("usa el intervalo registrado y lo formatea en minutos y segundos", () => {
    const start = "2026-12-11T00:00:00.000Z"
    const end = "2026-12-11T00:02:20.914Z"
    expect(secondsBetween(start, end)).toBe(140)
    expect(secondsBetween(start, Date.parse(end))).toBe(140)
    expect(secondsBetween(end, start)).toBeUndefined()
    expect(secondsBetween(start)).toBeUndefined()
    expect(secondsBetween("fecha inválida", end)).toBeUndefined()
    expect(formatDuration(0)).toBe("0 s")
    expect(formatDuration(60)).toBe("1 min")
    expect(formatDuration(140)).toBe("2 min 20 s")
    expect(formatClock(65)).toBe("1:05")
  })

  it("requiere la bandera de correo exacta o un fixture autorizado", () => {
    expect(emailOfferVisible(undefined)).toBe(false)
    expect(emailOfferVisible("true")).toBe(false)
    expect(emailOfferVisible("0")).toBe(false)
    expect(emailOfferVisible("1")).toBe(true)
    expect(emailOfferVisible(undefined, true)).toBe(true)
  })

  it("solo habilita el fixture en desarrollo local con la bandera configurada", () => {
    const local = { NODE_ENV: "development", XRAY_FIXTURE: "1" }
    expect(fixtureEnabled(local)).toBe(true)
    expect(fixtureEnabled({ ...local, NODE_ENV: "production" })).toBe(false)
    expect(fixtureEnabled({ ...local, VERCEL: "1" })).toBe(false)
    expect(fixtureEnabled({ ...local, VERCEL_ENV: "preview" })).toBe(false)
    expect(fixtureEnabled({ ...local, XRAY_FIXTURE: undefined })).toBe(false)
  })
})
