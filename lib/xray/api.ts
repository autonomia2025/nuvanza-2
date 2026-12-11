import { createHash, randomUUID } from "node:crypto"
import { after } from "next/server"
import { z } from "zod"
import { reportConsentVersion } from "../../app/xray/_components/offer-copy"
import { AnswersInput, CapacityLeadSchema, checkEmail, ContactInput, createSlug, EventInput, hashIp, LeadSchema, requestIp, StartInput, validBearer } from "./api-input"
import { BudgetExceeded, checkAdmission } from "./budget"
import { inlineExecutor } from "./executor/inline"
import { liveFindings } from "./live-findings"
import { emailConfigured, oneLine, sendEmail } from "../email"
import { SITE_URL } from "../site"
import { createRedactor } from "./log"
import { scrubContactData } from "./contact-scrub"
import { sendPlanEmail } from "./plan/delivery"
import { planModel } from "./plan/model"
import { prepareTarget } from "./pipeline"
import { emailOfferVisible, reportCounts } from "./presentation"
import { findVisibleRun, hasUnlockedReport } from "./run-access"
import { xrayServices } from "./runtime"
import { devProxyEnabled, resolvePublicAddress } from "./safe-fetch"
import { BusinessProfileSchema, TechSignalSchema } from "./schemas"
import { publicSources } from "./sources"
import type { PlanDeliveryStatus, ProspectContext, Store } from "./store"

type Services = ReturnType<typeof xrayServices>
type Route = (services: Services) => Promise<Response>
const maxBodyBytes = 16_384
const responseHeaders = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" }

class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code) }
}

function response(body: unknown, status = 200) {
  return Response.json(body, { status, headers: responseHeaders })
}

async function endpoint(operation: string, action: Route) {
  let services: Services | undefined
  try {
    services = xrayServices()
    return await action(services)
  } catch (error) {
    if (error instanceof ApiError) return response({ error: error.code }, error.status)
    if (error instanceof BudgetExceeded) return response({ error: "budget_unavailable" }, 429)
    if (services) services.log(operation, error)
    else console.error("[xray] runtime configuration unavailable")
    return response({ error: "unavailable" }, 503)
  }
}

async function input<T>(request: Request, schema: z.ZodType<T>) {
  if (!request.body || Number(request.headers.get("content-length")) > maxBodyBytes) throw new ApiError(400, "invalid_input")
  const reader = request.body.getReader()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let size = 0
  let text = ""
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      size += chunk.value.byteLength
      if (size > maxBodyBytes) {
        await reader.cancel()
        throw new ApiError(400, "invalid_input")
      }
      text += decoder.decode(chunk.value, { stream: true })
    }
    const parsed = schema.safeParse(JSON.parse(text + decoder.decode()))
    if (!parsed.success) throw new ApiError(400, "invalid_input")
    return parsed.data
  } catch {
    throw new ApiError(400, "invalid_input")
  } finally {
    reader.releaseLock()
  }
}

async function verifyTurnstile(token: string | undefined, secret: string, ip?: string) {
  if (!token) throw new ApiError(400, "verification_failed")
  let result: unknown
  try {
    const verified = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5_000),
      body: new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
    })
    if (!verified.ok) throw new Error(`Turnstile HTTP ${verified.status}.`)
    result = await verified.json()
  } catch {
    throw new Error("Turnstile verification service unavailable.")
  }
  if (!z.object({ success: z.literal(true) }).safeParse(result).success) throw new ApiError(400, "verification_failed")
}

export function startRun(request: Request, internal = false) {
  return endpoint("start run", async ({ config, store, log }) => {
    if (internal && !validBearer(request.headers.get("authorization"), config.XRAY_INTERNAL_TOKEN)) {
      throw new ApiError(401, "unauthorized")
    }
    const body = await input(request, StartInput)
    const redact = createRedactor(config)
    let target
    try {
      if (redact(body.url) !== body.url) throw new Error("Website URL contains secret material.")
      target = prepareTarget(body.url)
    } catch {
      throw new ApiError(400, "invalid_url")
    }
    if (config.XRAY_EXECUTOR === "workflow" && config.XRAY_STORE !== "supabase") {
      throw new Error("Workflow execution requires Supabase storage.")
    }
    if (!internal && config.XRAY_STORE === "supabase" && !config.XRAY_IP_HASH_SALT) {
      throw new Error("Supabase rate limiting requires XRAY_IP_HASH_SALT.")
    }
    const ip = requestIp(request)
    if (!internal && config.TURNSTILE_SECRET_KEY) await verifyTurnstile(body.turnstileToken, config.TURNSTILE_SECRET_KEY, ip)
    const ipHash = internal ? null : hashIp(ip, config.XRAY_IP_HASH_SALT)
    const day = new Date().toISOString().slice(0, 10)
    if (ipHash && !(await store.rateHit(`ip:${day}:${ipHash}`, 86_400, config.XRAY_MAX_RUNS_PER_IP_DAY))) {
      throw new ApiError(429, "rate_limited")
    }
    await checkAdmission(store, config)
    const domainKey = createHash("sha256").update(target.registrableDomain).digest("hex")
    const recent = await store.findRecentRun(target.registrableDomain, config.XRAY_CACHE_DAYS)
    if (recent && body.force && !(await store.rateHit(`force:${day}:${domainKey}`, 86_400, 1))) {
      throw new ApiError(429, "rate_limited")
    }
    const reused = body.force ? undefined : recent
    if (!reused && !(await store.rateHit(`domain:${day}:${domainKey}`, 86_400, 3))) {
      throw new ApiError(429, "rate_limited")
    }
    try {
      if (!devProxyEnabled()) await resolvePublicAddress(target.hostname, AbortSignal.timeout(4_000))
    } catch (error) {
      log("target verification", error)
      throw new ApiError(400, "website_unavailable")
    }
    const canForce = reused && (await Promise.all([
      !ipHash || store.rateAvailable(`ip:${day}:${ipHash}`, 86_400, config.XRAY_MAX_RUNS_PER_IP_DAY),
      store.rateAvailable(`force:${day}:${domainKey}`, 86_400, 1),
      store.rateAvailable(`domain:${day}:${domainKey}`, 86_400, 3),
    ])).every(Boolean)
    const run = await store.createRun({
      slug: createSlug(), domain: target.registrableDomain, targetUrl: target.url, ipHash,
      reusedFrom: reused?.id, budgetUsd: config.XRAY_RUN_BUDGET_USD, timeoutSeconds: config.XRAY_RUN_TIMEOUT_S,
      cacheDays: config.XRAY_CACHE_DAYS, dailyLimit: config.XRAY_DAILY_BUDGET_USD, monthlyLimit: config.XRAY_MONTHLY_BUDGET_USD,
    })
    try {
      const executor = config.XRAY_EXECUTOR === "workflow" ? (await import("./executor/workflow")).workflowExecutor : inlineExecutor
      await executor.start(run.id)
    } catch (error) {
      await store.finishRun(run.id, "failed")
      throw error
    }
    if (reused) {
      return response({ reuse: run.slug, canForce,
        ageDays: Math.max(0, Math.floor((Date.now() - Date.parse(reused.createdAt)) / 86_400_000)) })
    }
    return response({ slug: run.slug }, 202)
  })
}

async function runBySlug(store: Store, slug: string) {
  const run = await findVisibleRun(store, slug)
  if (!run) throw new ApiError(404, "not_found")
  return run
}

export function readRun(slug: string, etag?: string | null) {
  return endpoint("read run", async ({ store }) => {
    let run = await runBySlug(store, slug)
    if (["queued", "running"].includes(run.status) && Date.parse(run.deadlineAt) + 15_000 < Date.now()) {
      await store.finishRun(run.id, "failed")
      run = await runBySlug(store, slug)
    }
    const [stages, sources] = await Promise.all([store.getStages(run.id), store.listSources(run.id)])
    const business = BusinessProfileSchema.safeParse(stages.find(({ name, status }) => name === "business" && status === "done")?.output).data
    const technology = z.array(TechSignalSchema).safeParse(stages.find(({ name, status }) => name === "technology" && status === "done")?.output).data ?? []
    const crawled = stages.some(({ name, status }) => name === "fetch_site" && status === "done")
    const firstFindings = crawled || business ? {
      business: business ?? null, technology, sources: publicSources(sources.filter(({ origin }) => origin === "site_fetch")),
    } : null
    const live = liveFindings(stages, sources)
    const cited = new Set(live.industry.flatMap(({ sourceIds }) => sourceIds))
    const counts = run.status === "completed" && run.report ? reportCounts(run.report) : undefined
    const body = JSON.stringify({
      status: run.status, domain: run.domain, createdAt: run.createdAt, completedAt: run.completedAt,
      sourceCount: sources.length, unlocked: Boolean(run.unlockedAt),
      answersReceived: run.answers.length > 0,
      failure: run.status === "failed" ? publicFailure(stages) : undefined,
      stages: stages.map(({ name, status, durationMs, startedAt, completedAt, error }) => ({
        name, status: status === "skipped_budget" ? "skipped" : status, durationMs, startedAt, completedAt,
        ...(error === "budget" || status === "skipped_budget" ? { reason: "budget" } : {}),
      })),
      firstFindings, live, liveSources: publicSources(sources.filter(({ id }) => cited.has(id))),
      questions: business?.questions ?? [], counts,
      ...(run.unlockedAt && run.report ? { report: run.report, prototype: run.prototype } : {}),
    })
    const tag = `"${createHash("sha256").update(body).digest("base64url")}"`
    const headers = { ...responseHeaders, ETag: tag }
    if (tag === etag) return new Response(null, { status: 304, headers })
    return new Response(body, { headers: { ...headers, "Content-Type": "application/json" } })
  })
}

function publicFailure(stages: Awaited<ReturnType<Store["getStages"]>>) {
  const crawl = stages.find(({ name }) => name === "fetch_site")
  if (crawl?.status === "failed" && crawl.error && crawl.error !== "Run ended.") {
    return crawl.error.includes("disallowed by robots.txt") ? "robots_blocked" : "website_unavailable"
  }
  if (stages.some(({ name, status, error }) => name === "validate" && status === "failed" && error !== "Run ended.")) {
    return "website_unavailable"
  }
  return "failed"
}

export function saveAnswers(request: Request, slug: string) {
  return endpoint("save answers", async ({ store, config }) => {
    const body = await input(request, AnswersInput)
    const run = await runBySlug(store, slug)
    const stages = await store.getStages(run.id)
    const profile = BusinessProfileSchema.safeParse(stages.find(({ name, status }) => name === "business" && status === "done")?.output).data
    const questionIds = new Set(profile?.questions.map(({ id }) => id))
    if (!profile || body.answers.some(({ questionId }) => !questionIds.has(questionId))) throw new ApiError(400, "invalid_answers")
    const redact = createRedactor(config)
    await store.saveAnswers(run.id, body.answers.map((answer) => ({ ...answer, text: scrubContactData(redact(answer.text)), kind: "user_provided" })))
    return response({ saved: true })
  })
}

export function saveLead(request: Request, slug: string) {
  return endpoint("save lead", async (services) => {
    const { store, config } = services
    const data = await input(request, LeadSchema)
    const run = await runBySlug(store, slug)
    const lead = prepareLead(data, config)
    if (data.intent === "report_email") {
      if (!emailOfferVisible(process.env.XRAY_EMAIL_DELIVERY)) throw new ApiError(400, "invalid_input")
      // Asking for the report by email also opens it, so a visitor gives their email only once.
      const report = run.status === "completed" ? run.report : undefined
      if (!report) throw new ApiError(403, "report_locked")
      if (config.TURNSTILE_SECRET_KEY) await verifyTurnstile(data.turnstileToken, config.TURNSTILE_SECRET_KEY, requestIp(request))
      if (!(await store.rateHit(`report_email:${run.id}`, 3_600, 5))) throw new ApiError(429, "rate_limited")
      if (emailConfigured(config) && !(await store.rateAvailable("report_email:all", 86_400, 150))) {
        throw new ApiError(429, "rate_limited")
      }
      if (!run.unlockedAt) await store.saveLead(run.id, lead)
      const model = planModel(report, {
        domain: run.domain, slug: run.slug, generatedAt: run.completedAt ?? run.createdAt, bookingUrl: config.XRAY_BOOKING_URL,
      })
      const prospectContext: ProspectContext = {
        researchId: run.id, slug: run.slug, domain: run.domain, company: model.company, market: model.industry ?? null,
        opportunities: model.opportunities.map(({ id }) => ({ id, title: report.opportunities.find((item) => item.id === id)!.title })),
        firstInitiative: model.firstInitiative && { id: model.firstInitiative.id, title: model.firstInitiative.title },
        bookingOffered: Boolean(model.bookingUrl),
      }
      const receipt = randomUUID()
      const marketingConsent = data.marketingConsent === true
      if (!(await store.saveFollowup(run.domain, { ...lead, company: model.company }, run.id, "report_email", {
        receipt, marketingConsent, consentVersion: reportConsentVersion, prospectContext,
      }))) return response({ saved: true })

      notifyLead(services, { ...lead, company: model.company }, run.domain, "report_email", run.slug, marketingConsent)
      after(async () => {
        let status: Exclude<PlanDeliveryStatus, "pending"> = "failed"
        try {
          if (emailConfigured(config) && await store.rateHit("report_email:all", 86_400, 150)) {
            await sendPlanEmail(config, model, lead)
            status = "sent"
          }
        } catch {
          services.log("plan email", new Error("Plan email delivery failed."))
        }
        try {
          await store.finishPlanDelivery(run.id, receipt, status)
        } catch {
          services.log("plan email", new Error("Plan delivery result could not be saved."))
        }
      })
      return response({ saved: true, receipt }, 202)
    }
    if (data.intent === "contact") {
      if (run.status !== "completed" || !run.unlockedAt) throw new ApiError(403, "report_locked")
      if (!(await store.rateHit(`contact:${run.id}`, 3600, 5))) throw new ApiError(429, "rate_limited")
      if (await store.saveFollowup(run.domain, lead, run.id, "contact")) notifyLead(services, lead, run.domain, "contact", run.slug)
      return response({ saved: true })
    }
    if (data.intent === "capacity") {
      if (run.status !== "budget_exhausted") throw new ApiError(400, "invalid_input")
      if (!(await store.rateHit(`capacity-run:${run.id}`, 3600, 3))) throw new ApiError(429, "rate_limited")
      if (await store.saveFollowup(run.domain, lead)) notifyLead(services, lead, run.domain, "capacity")
      return response({ saved: true })
    }
    const { created } = await store.saveLead(run.id, lead)
    if (created) notifyLead(services, lead, run.domain, undefined, run.slug)
    return response({ unlocked: true })
  })
}

export function readPlanDelivery(request: Request, slug: string) {
  return endpoint("read plan delivery", async ({ store }) => {
    const receipt = z.uuidv4().safeParse(request.headers.get("x-plan-receipt"))
    if (!receipt.success) throw new ApiError(404, "not_found")
    const run = await runBySlug(store, slug)
    if (!hasUnlockedReport(run)) throw new ApiError(403, "report_locked")
    const status = await store.getPlanDelivery(run.id, receipt.data)
    if (!status) throw new ApiError(404, "not_found")
    return response({ status })
  })
}

export function saveCapacityLead(request: Request) {
  return endpoint("save capacity lead", async (services) => {
    const { store, config } = services
    const data = await input(request, CapacityLeadSchema)
    let domain: string
    try { domain = prepareTarget(data.url).registrableDomain }
    catch { throw new ApiError(400, "invalid_url") }
    if (config.XRAY_STORE === "supabase" && !config.XRAY_IP_HASH_SALT) throw new Error("Missing IP salt.")
    const lead = prepareLead(data, config)
    const ip = hashIp(requestIp(request), config.XRAY_IP_HASH_SALT)
    if (!(await store.rateHit(`capacity:${ip}`, 86_400, 3))) throw new ApiError(429, "rate_limited")
    if (await store.saveFollowup(domain, lead)) notifyLead(services, lead, domain, "capacity")
    return response({ saved: true })
  })
}

function prepareLead(data: z.infer<typeof LeadSchema>, config: Services["config"]) {
  const { allowed, freeProvider } = checkEmail(data.email)
  const redact = createRedactor(config)
  if (!allowed || redact(data.email) !== data.email) throw new ApiError(400, "invalid_email")
  return {
    email: data.email, freeProvider, name: data.name && redact(data.name),
    company: data.company && redact(data.company), role: data.role && redact(data.role),
  }
}

const leadLabels: Record<string, string> = {
  contact: "pidió una sesión", report_email: "pidió el informe por correo", capacity: "quiere ser avisado cuando haya cupo",
}

function notifyLead(services: Services, lead: ReturnType<typeof prepareLead>, domain: string, intent?: string, slug?: string, marketingConsent?: boolean) {
  const { config, log } = services
  notifyTeam(services, `X-Ray · ${domain} ${leadLabels[intent ?? ""] ?? "desbloqueó su informe"}`, [
    `Dominio investigado: ${domain}`,
    `Correo: ${lead.email}${lead.freeProvider ? " (correo personal)" : ""}`,
    lead.name && `Nombre: ${lead.name}`, lead.role && `Cargo: ${lead.role}`, lead.company && `Empresa: ${lead.company}`,
    slug && `Informe: ${SITE_URL}/xray/r/${slug}`,
    marketingConsent !== undefined && `Comunicaciones comerciales: ${marketingConsent ? "sí, autorizadas" : "no autorizadas"}`,
  ], lead.email)
  const webhook = config.XRAY_LEAD_WEBHOOK_URL
  if (webhook) {
    after(async () => {
      try {
        const result = await fetch(webhook, {
          method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5_000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...lead, domain, consent: true, intent, marketingConsent }),
        })
        if (!result.ok) log("lead webhook", new Error(`Webhook HTTP ${result.status}.`))
        await result.body?.cancel()
      } catch {
        log("lead webhook", new Error("Webhook delivery failed."))
      }
    })
  }
}

// Emails the team after the response is sent; delivery failures are logged, never shown to the visitor.
function notifyTeam({ config, log }: Services, subject: string, lines: (string | false | undefined)[], replyTo?: string) {
  const to = config.NOTIFY_EMAIL_TO
  if (!to || !emailConfigured(config)) return
  after(async () => {
    try {
      await sendEmail(config, { to, subject, replyTo, text: [...lines.filter(Boolean), "", "Enviado automáticamente por nuvanza.cl"].join("\n") })
    } catch (error) {
      log("team email", error)
    }
  })
}

// Browsers send Origin on cross-site POSTs; only accept the form from our own pages.
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) return true
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  try { return new URL(origin).host === host } catch { return false }
}

export function saveContactRequest(request: Request) {
  return endpoint("save contact request", async (services) => {
    const { store, config } = services
    if (!sameOrigin(request)) throw new ApiError(403, "forbidden")
    const data = await input(request, ContactInput)
    if (data.sitio) return response({ saved: true })
    const { allowed, freeProvider } = checkEmail(data.correo)
    if (!allowed) throw new ApiError(400, "invalid_email")
    if (config.XRAY_STORE === "supabase" && !config.XRAY_IP_HASH_SALT) throw new Error("Missing IP salt.")
    if (config.TURNSTILE_SECRET_KEY) await verifyTurnstile(data.verificacion || undefined, config.TURNSTILE_SECRET_KEY, requestIp(request))
    const ip = hashIp(requestIp(request), config.XRAY_IP_HASH_SALT)
    if (!(await store.rateHit(`contact:${ip}`, 86_400, 5)) || !(await store.rateHit("contact:all", 86_400, 200))) {
      throw new ApiError(429, "rate_limited")
    }
    await store.saveContactRequest({ name: data.nombre, company: data.empresa, email: data.correo, message: data.mensaje, freeProvider })
    notifyTeam(services, `Nueva solicitud de ${oneLine(data.nombre, 60)} · ${oneLine(data.empresa, 60)}`, [
      `Nombre: ${data.nombre}`, `Empresa: ${data.empresa}`, `Correo: ${data.correo}${freeProvider ? " (correo personal)" : ""}`,
      "", "Mensaje:", data.mensaje, "", "Responde este correo para escribirle directamente.",
    ], data.correo)
    return response({ saved: true })
  })
}

export function saveEvent(request: Request) {
  return endpoint("save event", async ({ store }) => {
    const { slug, type } = await input(request, EventInput)
    const run = await runBySlug(store, slug)
    if ((type === "report_opened" || type === "demo_opened" || type === "shared") && (!run.unlockedAt || run.status !== "completed")) {
      throw new ApiError(403, "report_locked")
    }
    const rateKey = `event:${run.id}:${type}`
    if (await store.rateHit(rateKey, 60, 5)) await store.addEvent(run.id, type)
    return response({ recorded: true }, 202)
  })
}
