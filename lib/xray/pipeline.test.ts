import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { parseConfig } from "./config"
import { CompletionFailure, strictFormat, type CompletionOptions, type Llm } from "./openrouter"
import { runPipeline } from "./pipeline"
import type { BusinessProfile, Claim, Opportunity } from "./schemas"
import { MemoryStore } from "./store/memory"

const html = readFileSync(new URL("./fixtures/company.html", import.meta.url), "utf8")
const observed = (text: string, sourceIds = ["S1"]): Claim => ({ text, sourceIds, kind: "observed" })
const hypothesis: Claim = { text: "Formularios por tipo de grúa podrían ordenar las solicitudes.", kind: "ai_hypothesis",
  sourceIds: ["S1"], rationale: "El sitio tiene un formulario general y describe arriendo para obras." }
const profile: BusinessProfile = {
  name: observed("Arriendo Cordillera"), summary: observed("Arriendo de grúas en Santiago."),
  businessModel: observed("Arriendo para obras"), offerings: [observed("Arriendo de grúas")],
  positioning: observed("Arriendo para obras"), market: observed("Obras en Santiago"), location: observed("Santiago"),
  questions: [{ id: "q1", question: "¿Cómo reciben hoy las solicitudes de arriendo?" }],
}
const items: Opportunity[] = ["Consulta inicial", "Confirmación de fechas", "Seguimiento de solicitudes", "Registro de cotizaciones"]
  .map((title, index) => ({ id: `o${index + 1}`, title, problem: observed("El sitio muestra un formulario general."), hypothesis,
    impact: 5 - index, effort: 2, evidence: [observed("Formulario de contacto")], archetypes: ["commercial_management"] }))
const horizon = { objective: "Validar el flujo de cotización", actions: ["Revisar una solicitud de grúa"], opportunityIds: ["o1"] }
const rawPlan = {
  solutions: items.slice(0, 3).map((item, index) => ({
    id: `s${index}`, title: item.title, opportunityIds: [item.id], archetype: item.archetypes[0],
    flow: [{ title: "Revisar", description: "Revisar la solicitud de arriendo." }],
    integrations: [{ name: "CRM", purpose: "Asociar la consulta." }, { name: "Tecnología sin firma", purpose: "Eliminar." }],
  })),
  roadmap: { shortTerm: horizon, mediumTerm: horizon, longTerm: horizon },
  prototype: { schemaVersion: 2 },
}

async function setup(options: { fail?: string; runBudget?: string; repairBusiness?: boolean } = {}) {
  const config = parseConfig(options.runBudget ? { XRAY_RUN_BUDGET_USD: options.runBudget } : {})
  const store = new MemoryStore()
  const create = (slug: string, reusedFrom?: string) => store.createRun({
    slug, reusedFrom, domain: "cordillera.cl", targetUrl: "https://cordillera.cl/", ipHash: null,
    budgetUsd: config.XRAY_RUN_BUDGET_USD, timeoutSeconds: 240, cacheDays: 14, dailyLimit: 10, monthlyLimit: 150,
  })
  const run = await create("test")
  const order: string[] = []
  const pending = new Set<string>()
  const overlap: string[] = []
  const llm: Llm = {
    async complete<T>(request: CompletionOptions<T>) {
      strictFormat(request.schema)
      const { name } = request
      order.push(name)
      const usage = { model: request.models[0], provider: "mock", inputTokens: 200, outputTokens: 100, costUsd: 0.001,
        searches: request.search ? 1 : 0 }
      const id = await request.reserve(0.015)
      if (name === "competitive" || name === "industry") {
        pending.add(name)
        await Promise.resolve()
        if (pending.size > 1) overlap.push(name)
        pending.delete(name)
      }
      if (name === options.fail) {
        await request.settle(id, usage, "rejected")
        throw new CompletionFailure("Mock failure.")
      }
      let raw: unknown
      let citations: { url: string; content: string }[] = []
      switch (name) {
        case "business":
          if (options.repairBusiness) {
            await request.settle(id, usage, "invalid")
            const retry = await request.reserve(0.015)
            await request.settle(retry, usage, "ok")
            return { output: request.schema.parse(profile), citations: [] }
          }
          raw = profile
          break
        case "competitive":
          raw = { candidates: [
            { name: "Rival", citationUrl: "https://rival.cl/", positioning: observed("Arriendo en Santiago.", ["SEARCH"]) },
            { name: "Inventada", citationUrl: "https://inventada.cl/", positioning: observed("Arriendo", ["SEARCH"]) },
          ] }
          citations = [{ url: "https://rival.cl/", content: "Arriendo en Santiago." }]
          break
        case "industry":
          raw = { findings: [{ type: "case", region: "Canadá", organization: "Renta Norte",
            claim: { text: "Renta Norte documentó la automatización de reservas.", kind: "documented_trend", sourceIds: ["SEARCH"] },
            citationUrls: ["https://renta-norte.ca/"] }] }
          citations = [{ url: "https://renta-norte.ca/", content: "Renta Norte automated its booking." }]
          break
        case "opportunities": raw = { opportunities: items }; break
        case "solutions": {
          expect(request.schema.safeParse(rawPlan).success).toBe(false)
          await request.settle(id, usage, "invalid")
          const retry = await request.reserve(0.015)
          await request.settle(retry, usage, "invalid")
          const fallback = request.recoverInvalid?.(rawPlan)
          if (!fallback) throw new Error("Prototype did not recover")
          return { output: request.schema.parse(fallback), citations: [] }
        }
        case "quality": raw = { corrections: [], questions: [] }; break
        case "compose": raw = { executiveSummary: hypothesis }; break
      }
      const output = request.schema.parse(raw)
      await request.settle(id, usage, "ok")
      return { output, citations }
    },
  }
  const fetch = vi.fn(async (url: string) => ({
    finalUrl: url, headers: { "content-type": "text/html" }, status: 200, html,
  }))
  const deps = { config, store, llm, resolve: async () => ({ address: "192.0.2.1", family: 4 }), fetch, log: vi.fn() }
  return { run, store, deps, order, overlap, fetch, create }
}

describe("X-Ray pipeline with mocked providers", () => {
  it("runs the parallel research branches, validates output and recovers an invalid prototype", async () => {
    const { run, store, deps, order, overlap, fetch } = await setup()
    const result = await runPipeline(run.id, deps)
    expect(result?.status).toBe("completed")
    expect(result?.report?.competitors.map(({ name }) => name)).toEqual(["Rival"])
    expect(result?.report?.industry).toHaveLength(1)
    expect(result?.report?.technology.map(({ name }) => name)).toContain("WordPress")
    expect(result?.report?.solutions[0].integrations.map(({ name }) => name)).toEqual(["CRM"])
    expect(result?.prototype?.company.name).toBe(profile.name.text)
    expect(result?.prototype?.schemaVersion).toBe(1)
    expect(fetch).toHaveBeenCalledTimes(6)
    expect(overlap).not.toHaveLength(0)
    expect(order.indexOf("opportunities")).toBeGreaterThan(order.indexOf("industry"))
    expect((await store.listAttempts(run.id)).length).toBe(8)
    await runPipeline(run.id, deps)
    expect((await store.listAttempts(run.id)).length).toBe(8)
  })

  it("continues when a noncritical stage fails and includes the real stage status in the report", async () => {
    const { run, deps } = await setup({ fail: "competitive" })
    const result = await runPipeline(run.id, deps)
    expect(result?.report?.competitors).toEqual([])
    expect(result?.report?.stageNotes).toContainEqual(expect.objectContaining({ stage: "competitive", status: "failed" }))
  })

  it("safely stops when a critical stage cannot reserve and preserves optional budget skips", async () => {
    const { run, store, deps } = await setup({ runBudget: "0.015" })
    expect((await runPipeline(run.id, deps))?.status).toBe("budget_exhausted")
    const stages = await store.getStages(run.id)
    expect(stages.find(({ name }) => name === "opportunities")).toMatchObject({ status: "skipped", error: "budget" })
    expect(stages.find(({ name }) => name === "industry")).toMatchObject({ status: "skipped", error: "budget" })
    expect(await store.listAttempts(run.id)).toHaveLength(1)
  })

  it("persists both attempts when the provider retries an invalid response", async () => {
    const { run, store, deps } = await setup({ repairBusiness: true })
    expect((await runPipeline(run.id, deps))?.status).toBe("completed")
    expect((await store.getStages(run.id)).find(({ name }) => name === "business")).toMatchObject({ status: "done", attempts: 2 })
    expect((await store.listAttempts(run.id, "business")).map(({ outcome }) => outcome)).toEqual(["invalid", "ok"])
  })

  it("reuses only public stages under a fresh slug and keeps answers and unlock private", async () => {
    const { run, store, deps, order, fetch, create } = await setup()
    await store.saveAnswers(run.id, [{ questionId: "q1", text: "Dato privado", kind: "user_provided" }])
    await store.saveLead(run.id, { email: "equipo@empresa.cl", freeProvider: false })
    await runPipeline(run.id, deps)
    const recent = await store.findRecentRun(run.domain, 14)
    const reused = await create("reused", recent?.id)
    order.length = 0
    fetch.mockClear()
    const result = await runPipeline(reused.id, deps)
    expect(result).toMatchObject({ status: "completed", unlockedAt: null, leadId: null, answers: [] })
    expect(order).toEqual(["opportunities", "solutions", "quality", "compose"])
    expect(fetch).not.toHaveBeenCalled()
  })
})
