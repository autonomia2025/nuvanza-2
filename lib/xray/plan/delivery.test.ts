import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GET as download } from "../../../app/xray/r/[slug]/plan/route"
import { reportConsentVersion } from "../../../app/xray/_components/offer-copy"
import { readPlanDelivery, saveLead } from "../api"
import { createSlug } from "../api-input"
import { parseConfig, type XrayConfig } from "../config"
import { OpenRouter } from "../openrouter"
import { loadReviewFixture } from "../review-fixture"
import { xrayServices } from "../runtime"
import { MemoryStore } from "../store/memory"
import { planModel } from "./model"

const { pending, runtime } = vi.hoisted(() => ({
  pending: [] as (() => Promise<void>)[],
  runtime: { store: undefined as unknown as MemoryStore, config: undefined as unknown as XrayConfig, log: vi.fn() },
}))
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => { pending.push(task) } }))
vi.mock("../runtime", () => ({ xrayServices: () => runtime }))

const { report, domain } = loadReviewFixture()
const lead = { email: "ana@empresa.cl", name: "Ana", consent: true, intent: "report_email" }
const request = (body: unknown = lead) => new Request("https://www.nuvanza.cl/api/xray/runs/lead", {
  method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.9" }, body: JSON.stringify(body),
})
const downloadFor = (slug: string) => download(new Request(`https://www.nuvanza.cl/xray/r/${slug}/plan`), {
  params: Promise.resolve({ slug }),
})
const statusRequest = (receipt: string) => new Request("https://www.nuvanza.cl/api/xray/runs/lead", {
  headers: { "x-plan-receipt": receipt },
})

async function newRun({ completed = true, unlocked = true }: { completed?: boolean; unlocked?: boolean } = {}) {
  const { store } = xrayServices()
  const run = await store.createRun({ slug: createSlug(), domain, targetUrl: `https://${domain}/`,
    ipHash: null, budgetUsd: 0.8, timeoutSeconds: 240, cacheDays: 14, dailyLimit: 10, monthlyLimit: 150 })
  if (completed) await store.finishRun(run.id, "completed", { report })
  if (unlocked) await store.saveLead(run.id, { email: "visitante@empresa.cl", freeProvider: false })
  return run
}

async function runAfter() {
  await Promise.all(pending.splice(0).map((task) => task()))
}

beforeEach(() => {
  runtime.store = new MemoryStore()
  runtime.config = parseConfig({ RESEND_API_KEY: "test-resend", EMAIL_FROM: "Nuvanza <hola@nuvanza.cl>",
    XRAY_BOOKING_URL: "https://example.com/agenda", NOTIFY_EMAIL_TO: "equipo@nuvanza.cl" })
  vi.stubEnv("XRAY_EMAIL_DELIVERY", "1")
  runtime.log.mockClear()
})

afterEach(() => {
  pending.length = 0
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("entrega privada del plan", () => {
  it("guarda los consentimientos y el contexto mínimo, envía el adjunto después de responder y deduplica sin usar OpenRouter", async () => {
    const { store, config } = xrayServices()
    const run = await newRun()
    const addEvent = vi.spyOn(store, "addEvent")
    const rateHit = vi.spyOn(store, "rateHit")
    const followup = vi.spyOn(store, "saveFollowup")
    const llm = vi.spyOn(OpenRouter.prototype, "complete").mockRejectedValue(new Error("Unexpected OpenRouter call"))
    const fetcher = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      // React PDF's Yoga loader may probe its bundled WASM via a local file URL.
      if (String(url).startsWith("file:")) throw new TypeError("Use the local WASM loader")
      expect(url).toBe("https://api.resend.com/emails")
      return new Response(null, { status: 200 })
    })
    const [response, duplicate] = await Promise.all([
      saveLead(request({ ...lead, marketingConsent: true }), run.slug),
      saveLead(request({ ...lead, marketingConsent: true }), run.slug),
    ])
    expect([response.status, duplicate.status].sort()).toEqual([200, 202])
    const { receipt } = await (response.status === 202 ? response : duplicate).json()
    expect(await (await readPlanDelivery(statusRequest(receipt), run.slug)).json()).toEqual({ status: "pending" })
    expect((await readPlanDelivery(statusRequest(randomUUID()), run.slug)).status).toBe(404)
    const model = planModel(report, { domain, slug: run.slug, generatedAt: run.createdAt, bookingUrl: config.XRAY_BOOKING_URL })
    const expectedContext = {
      researchId: run.id, slug: run.slug, domain, company: model.company, market: model.industry,
      opportunities: model.opportunities.map(({ id }) => ({ id, title: report.opportunities.find((item) => item.id === id)!.title })),
      firstInitiative: model.firstInitiative && { id: model.firstInitiative.id, title: model.firstInitiative.title },
      bookingOffered: true,
    }
    expect(followup).toHaveBeenCalledWith(domain, { email: lead.email, name: lead.name, freeProvider: false, company: model.company, role: undefined },
      run.id, "report_email", { receipt, marketingConsent: true, consentVersion: reportConsentVersion, prospectContext: expectedContext })
    const stored = (store as unknown as { planFollowups: Map<string, unknown> }).planFollowups.get(`${run.id}:${receipt}`)
    expect(stored).toEqual({ receipt, marketingConsent: true, consentVersion: reportConsentVersion, prospectContext: expectedContext,
      reportConsentAt: expect.any(String), marketingConsentAt: expect.any(String), status: "pending" })
    expect(addEvent.mock.calls).toEqual([[run.id, "report_email_requested"], [run.id, "marketing_consent_given"]])
    expect(fetcher).not.toHaveBeenCalled()
    await runAfter()
    expect(await (await readPlanDelivery(statusRequest(receipt), run.slug)).json()).toEqual({ status: "sent" })
    expect(addEvent.mock.calls.at(-1)).toEqual([run.id, "report_email_sent"])
    expect(rateHit.mock.calls.filter(([key]) => key === "report_email:all")).toEqual([["report_email:all", 86_400, 150]])
    expect(llm).not.toHaveBeenCalled()
    const messages = fetcher.mock.calls.filter(([url]) => url === "https://api.resend.com/emails")
      .map(([, init]) => JSON.parse(String(init?.body)))
    expect(messages).toHaveLength(2)
    expect(messages.find(({ to }) => to[0] === "equipo@nuvanza.cl")?.text).toContain("Comunicaciones comerciales: sí, autorizadas")
    const visitor = messages.find(({ to }) => to[0] === lead.email)
    expect(visitor).toMatchObject({ reply_to: "hola@nuvanza.cl",
      subject: `Tu informe Nuvanza X-Ray y tu plan de 30 días · ${model.company}` })
    expect(visitor.text).toContain(model.reportUrl)
    expect(visitor.html).toContain(model.bookingUrl)
    expect(visitor.attachments).toHaveLength(1)
    expect(visitor.attachments[0].filename).toBe("30-dias-nuvanza.pdf")
    expect(Buffer.from(visitor.attachments[0].content, "base64").subarray(0, 5).toString()).toBe("%PDF-")
  }, 15_000)

  it("aplica el límite global a investigaciones distintas antes de generar adjuntos", async () => {
    const { store } = xrayServices()
    const first = await newRun()
    const second = await newRun()
    for (let i = 0; i < 150; i++) expect(await store.rateHit("report_email:all", 86_400, 150)).toBe(true)
    for (const run of [first, second]) {
      expect((await saveLead(request(), run.slug)).status).toBe(429)
    }
    expect(pending).toHaveLength(0)
  })

  it("verifica Turnstile al configurar el secreto y registra la solicitud aunque falte correo transaccional", async () => {
    const run = await newRun()
    Object.assign(runtime.config, { TURNSTILE_SECRET_KEY: "turnstile-test", RESEND_API_KEY: undefined })
    const fetcher = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ success: false }))
      .mockResolvedValueOnce(Response.json({ success: true }))
    const addEvent = vi.spyOn(runtime.store, "addEvent")
    expect(await (await saveLead(request(), run.slug)).json()).toEqual({ error: "verification_failed" })
    expect(fetcher).not.toHaveBeenCalled()
    expect((await saveLead(request({ ...lead, turnstileToken: "invalid" }), run.slug)).status).toBe(400)
    const response = await saveLead(request({ ...lead, turnstileToken: "valid" }), run.slug)
    expect(response.status).toBe(202)
    const { receipt } = await response.json()
    expect(fetcher.mock.calls[1][0]).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify")
    expect((fetcher.mock.calls[1][1]?.body as URLSearchParams).get("response")).toBe("valid")
    const saved = (runtime.store as unknown as { planFollowups: Map<string, unknown> }).planFollowups.get(`${run.id}:${receipt}`)
    expect(saved).toMatchObject({ reportConsentAt: expect.any(String), marketingConsent: false, marketingConsentAt: null })
    await runAfter()
    expect(await (await readPlanDelivery(statusRequest(receipt), run.slug)).json()).toEqual({ status: "failed" })
    expect(addEvent.mock.calls).toEqual([[run.id, "report_email_requested"], [run.id, "report_email_failed"]])
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it("registra un fallo de entrega sin guardar el error del proveedor", async () => {
    const run = await newRun()
    runtime.config.NOTIFY_EMAIL_TO = undefined
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("ana@empresa.cl", { status: 422 }))
    const { receipt } = await (await saveLead(request(), run.slug)).json()
    await runAfter()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(await runtime.store.getPlanDelivery(run.id, receipt)).toBe("failed")
    expect(runtime.log.mock.calls).toEqual([["plan email", new Error("Plan email delivery failed.")]])
  })

  it("descarga solo informes desbloqueados, no indexables, con límites de generación y de eventos", async () => {
    const locked = await newRun({ unlocked: false })
    const incomplete = await newRun({ completed: false })
    const run = await newRun()
    expect((await downloadFor(createSlug())).status).toBe(404)
    expect((await downloadFor("invalid")).status).toBe(404)
    expect((await downloadFor("demo")).status).toBe(404)
    expect((await downloadFor(locked.slug)).status).toBe(403)
    expect((await downloadFor(incomplete.slug)).status).toBe(403)
    const { store } = xrayServices()
    const addEvent = vi.spyOn(store, "addEvent")
    const response = await downloadFor(run.slug)
    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("application/pdf")
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    expect(response.headers.get("Content-Disposition")).toBe('inline; filename="30-dias-nuvanza.pdf"')
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow")
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer")
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-")
    expect((await downloadFor(run.slug)).status).toBe(200)
    expect(addEvent.mock.calls).toEqual([[run.id, "plan_downloaded"]])
    for (let i = 0; i < 8; i++) await store.rateHit(`plan_download:${run.id}`, 3_600, 10)
    expect((await downloadFor(run.slug)).status).toBe(429)
  }, 15_000)

  it("sirve el PDF de muestra únicamente en el fixture local habilitado", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("VERCEL", undefined)
    vi.stubEnv("VERCEL_ENV", undefined)
    vi.stubEnv("XRAY_FIXTURE", "1")
    const response = await downloadFor("demo")
    expect(response.status).toBe(200)
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow")
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-")
    vi.stubEnv("VERCEL", "1")
    expect((await downloadFor("demo")).status).toBe(404)
  }, 15_000)
})
