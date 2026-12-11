import { describe, expect, it, vi } from "vitest"
import { readRun, saveAnswers, saveCapacityLead, saveContactRequest, saveEvent, saveLead, startRun } from "./api"
import { createSlug } from "./api-input"
import { xrayServices } from "./runtime"
import { ReportSchema } from "./schemas"
import { capabilityMatrix } from "./stages/capabilities"

vi.mock("./runtime", async () => {
  const { parseConfig } = await import("./config")
  const { MemoryStore } = await import("./store/memory")
  const config = parseConfig({ XRAY_INTERNAL_TOKEN: "mock-internal-token" })
  const store = new MemoryStore()
  return { xrayServices: () => ({ config, store, log: vi.fn() }) }
})

vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), after: vi.fn() }))

const request = (value: unknown) => new Request("https://nuvanza.cl/api/xray/runs", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value),
})

describe("X-Ray route handlers", () => {
  it("rejects invalid JSON input and rejects unauthorized internal starts before network work", async () => {
    expect((await startRun(request({ url: "empresa.cl", force: 1 }))).status).toBe(400)
    expect((await startRun(request({ url: "http://127.0.0.1" }))).status).toBe(400)
    expect((await startRun(request({ url: "empresa.cl" }), true)).status).toBe(401)
    expect((await saveEvent(request({ slug: createSlug(), type: "lead_submitted" }))).status).toBe(400)
  })

  it("serves only public progress until consent unlocks the report and keeps costs private", async () => {
    const { store } = xrayServices()
    const slug = createSlug()
    const run = await store.createRun({ slug, domain: "empresa.cl", targetUrl: "https://empresa.cl/",
      ipHash: null, budgetUsd: 0.8, timeoutSeconds: 240, cacheDays: 14, dailyLimit: 10, monthlyLimit: 150 })
    await store.startRun(run.id)
    const source = { id: "S1", url: "https://empresa.cl/", title: "Empresa", origin: "site_fetch" as const,
      retrievedAt: "2026-12-10T00:00:00Z" }
    const claim = { text: "Arriendo de grúas", kind: "observed" as const, sourceIds: [source.id] }
    const business = { name: claim, summary: claim, businessModel: claim, offerings: [], positioning: claim,
      market: claim, location: claim, questions: [{ id: "q1", question: "¿Cómo se registra una solicitud?" }] }
    await store.beginStage(run.id, "fetch_site", "test")
    await store.saveStage(run.id, { name: "fetch_site", status: "done", costUsd: 0, attempts: 1, searches: 0, tools: [] }, [source])
    expect(await (await readRun(slug)).json()).toMatchObject({ firstFindings: { business: null, sources: [source] } })
    await store.beginStage(run.id, "business", "test")
    await store.saveStage(run.id, { name: "business", status: "done", model: "private-model", provider: "private-provider",
      costUsd: 0.003, attempts: 1, searches: 0, tools: [], output: business })
    const horizon = { objective: "Revisar arriendos", actions: ["Revisar formulario"], opportunityIds: [] }
    const report = ReportSchema.parse({ business, executiveSummary: claim, capabilityMatrix: capabilityMatrix({}, []),
      industry: [], competitors: [], technology: [], opportunities: [], solutions: [], validationQuestions: [], sources: [source],
      stageNotes: [], roadmap: { shortTerm: horizon, mediumTerm: horizon, longTerm: horizon } })
    await store.finishRun(run.id, "completed", { report })
    expect((await saveAnswers(request({ answers: [{ questionId: "q2", text: "Dato" }] }), slug)).status).toBe(400)
    expect((await saveAnswers(request({ answers: [{ questionId: "q1", text: "Dato" }] }), slug)).status).toBe(200)
    expect((await store.getRun(run.id))?.answers[0]).toMatchObject({ kind: "user_provided" })

    const locked = await readRun(slug)
    expect(locked.headers.get("Cache-Control")).toBe("no-store")
    expect(locked.headers.get("X-Robots-Tag")).toBe("noindex")
    const result = await locked.json()
    expect(result).toMatchObject({ status: "completed", domain: "empresa.cl", firstFindings: { business },
      sourceCount: 1, unlocked: false, answersReceived: true, questions: business.questions,
      counts: { sources: 1, competitors: 0, opportunities: 0, solutions: 0 } })
    expect((await readRun(slug, locked.headers.get("ETag"))).status).toBe(304)
    expect(result).not.toHaveProperty("report")
    expect(JSON.stringify(result.stages)).not.toMatch(/cost|private-model|private-provider/)
    expect((await saveLead(request({ email: "demo@mailinator.com", consent: true }), slug)).status).toBe(400)
    expect((await saveLead(request({ email: "equipo@empresa.cl", consent: true, intent: "contact" }), slug)).status).toBe(403)
    const email = { email: "contacto@empresa.cl", consent: true, intent: "report_email" }
    vi.stubEnv("XRAY_EMAIL_DELIVERY", "0")
    try {
      expect((await saveLead(request(email), slug)).status).toBe(400)
      vi.stubEnv("XRAY_EMAIL_DELIVERY", "1")
      expect((await saveLead(request({ ...email, consent: false }), slug)).status).toBe(400)
      expect((await store.getRun(run.id))?.unlockedAt).toBeNull()
      // Asking for the report and plan by email opens the report too.
      const requested = await saveLead(request(email), slug)
      expect(requested.status).toBe(202)
      expect(await requested.json()).toMatchObject({ saved: true, receipt: expect.any(String) })
      expect((await store.getRun(run.id))?.unlockedAt).toBeTruthy()
    } finally { vi.unstubAllEnvs() }
    expect((await readRun(slug, locked.headers.get("ETag"))).status).toBe(200)
    expect((await saveLead(request({ email: "equipo@empresa.cl", consent: true }), slug)).status).toBe(200)
    expect((await (await readRun(slug)).json()).report).toEqual(report)
    const addEvent = vi.spyOn(store, "addEvent")
    try {
      for (const type of ["report_opened", "demo_opened", "booking_clicked", "shared"] as const) {
        expect((await saveEvent(request({ slug, type }))).status).toBe(202)
        expect(addEvent).toHaveBeenCalledWith(run.id, type)
      }
      const contact = { email: "contacto@empresa.cl", consent: true, intent: "contact" }
      expect(await (await saveLead(request(contact), slug)).json()).toEqual({ saved: true })
      expect(await (await saveLead(request(contact), slug)).json()).toEqual({ saved: true })
      expect(addEvent.mock.calls.filter(([, type]) => type === "contact_requested")).toHaveLength(1)
    } finally { addEvent.mockRestore() }
  })

  it("publishes a safe robots failure and collects a consented lead when admission has no run", async () => {
    const { store } = xrayServices()
    const slug = createSlug()
    const run = await store.createRun({ slug, domain: "empresa.cl", targetUrl: "https://empresa.cl/",
      ipHash: null, budgetUsd: 0.8, timeoutSeconds: 240, cacheDays: 14, dailyLimit: 10, monthlyLimit: 150 })
    await store.startRun(run.id)
    await store.beginStage(run.id, "fetch_site", "test")
    await store.saveStage(run.id, { name: "fetch_site", status: "failed", error: "Access to this path is disallowed by robots.txt.",
      costUsd: 0, attempts: 1, searches: 0, tools: [] })
    await store.finishRun(run.id, "failed")
    expect(await (await readRun(slug)).json()).toMatchObject({ status: "failed", failure: "robots_blocked" })
    const lead = { url: "empresa.cl", email: "equipo@empresa.cl", consent: true }
    expect((await saveCapacityLead(request({ ...lead, consent: false }))).status).toBe(400)
    expect(await (await saveCapacityLead(request(lead))).json()).toEqual({ saved: true })
  })

  it("stores landing contact requests from our own origin and ignores bots", async () => {
    const { store } = xrayServices()
    const saved = (store as unknown as { contactRequests: unknown[] }).contactRequests
    const contact = (body: unknown, origin = "https://nuvanza.cl") => new Request("https://nuvanza.cl/api/contact", {
      method: "POST", headers: { "Content-Type": "application/json", Origin: origin, Host: "nuvanza.cl",
        "X-Forwarded-For": "203.0.113.9" }, body: JSON.stringify(body),
    })
    const valid = { tipo: "proyecto", nombre: "Ana", empresa: "Grúas Sur", correo: "Ana@GruasSur.cl",
      mensaje: "Queremos automatizar cotizaciones.\r\n\r\n\r\nGracias." }

    expect((await saveContactRequest(contact(valid, "https://otro.cl"))).status).toBe(403)
    expect((await saveContactRequest(contact({ ...valid, correo: "no-es-correo" }))).status).toBe(400)
    expect((await saveContactRequest(contact({ ...valid, sitio: "https://spam.example" }))).status).toBe(200)
    expect(saved).toHaveLength(0)

    expect((await saveContactRequest(contact(valid))).status).toBe(200)
    expect(saved).toEqual([{ name: "Ana", company: "Grúas Sur", email: "ana@gruassur.cl",
      message: "Queremos automatizar cotizaciones.\n\nGracias.", freeProvider: false }])
    for (let i = 0; i < 4; i++) await saveContactRequest(contact(valid))
    expect((await saveContactRequest(contact(valid))).status).toBe(429)
    expect(saved).toHaveLength(5)
  })

  it("requires a valid Turnstile token on the contact form once a secret is configured", async () => {
    const { config } = xrayServices()
    const saved = (xrayServices().store as unknown as { contactRequests: unknown[] }).contactRequests
    const before = saved.length
    const contact = (verificacion?: string) => new Request("https://nuvanza.cl/api/contact", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.7" },
      body: JSON.stringify({ nombre: "Ana", empresa: "Grúas Sur", correo: "ana@gruassur.cl", mensaje: "Hola", verificacion }),
    })
    const fetchMock = vi.spyOn(globalThis, "fetch")
    Object.assign(config, { TURNSTILE_SECRET_KEY: "turnstile-test-secret" })
    try {
      expect(await (await saveContactRequest(contact())).json()).toEqual({ error: "verification_failed" })
      fetchMock.mockResolvedValueOnce(Response.json({ success: false }))
      expect((await saveContactRequest(contact("bad-token"))).status).toBe(400)
      fetchMock.mockResolvedValueOnce(Response.json({ success: true }))
      expect((await saveContactRequest(contact("good-token"))).status).toBe(200)
      expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify")
      expect(saved).toHaveLength(before + 1)
    } finally {
      Object.assign(config, { TURNSTILE_SECRET_KEY: undefined })
      fetchMock.mockRestore()
    }
  })
})
