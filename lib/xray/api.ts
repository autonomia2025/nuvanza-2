import { createHash } from "node:crypto"
import { after } from "next/server"
import { z } from "zod"
import { AnswersInput, checkEmail, createSlug, EventInput, hashIp, LeadSchema, requestIp, SlugSchema, StartInput, validBearer } from "./api-input"
import { BudgetExceeded, checkAdmission } from "./budget"
import { inlineExecutor } from "./executor/inline"
import { createRedactor } from "./log"
import { prepareTarget } from "./pipeline"
import { xrayServices } from "./runtime"
import { resolvePublicAddress } from "./safe-fetch"
import { BusinessProfileSchema, TechSignalSchema } from "./schemas"
import { publicSources } from "./sources"
import type { Store } from "./store"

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
      await resolvePublicAddress(target.hostname, AbortSignal.timeout(4_000))
    } catch (error) {
      log("target verification", error)
      throw new ApiError(400, "website_unavailable")
    }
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
    if (reused) return response({ reuse: run.slug, ageDays: Math.floor((Date.now() - Date.parse(reused.createdAt)) / 86_400_000) })
    return response({ slug: run.slug }, 202)
  })
}

async function runBySlug(store: Store, slug: string) {
  if (!SlugSchema.safeParse(slug).success) throw new ApiError(404, "not_found")
  const run = await store.getRunBySlug(slug)
  if (!run || Date.parse(run.expiresAt) <= Date.now()) throw new ApiError(404, "not_found")
  return run
}

export function readRun(slug: string) {
  return endpoint("read run", async ({ store }) => {
    let run = await runBySlug(store, slug)
    if (["queued", "running"].includes(run.status) && Date.parse(run.deadlineAt) + 15_000 < Date.now()) {
      await store.finishRun(run.id, "failed")
      run = await runBySlug(store, slug)
    }
    const stages = await store.getStages(run.id)
    const business = BusinessProfileSchema.safeParse(stages.find(({ name, status }) => name === "business" && status === "done")?.output).data
    const technology = z.array(TechSignalSchema).safeParse(stages.find(({ name, status }) => name === "technology" && status === "done")?.output).data ?? []
    const firstFindings = business ? {
      business, technology, sources: publicSources((await store.listSources(run.id)).filter(({ origin }) => origin === "site_fetch")),
    } : null
    return response({
      status: run.status,
      stages: stages.map(({ name, status, durationMs, startedAt, completedAt, error }) => ({
        name, status: status === "skipped_budget" ? "skipped" : status, durationMs, startedAt, completedAt,
        ...(error === "budget" || status === "skipped_budget" ? { reason: "budget" } : {}),
      })),
      firstFindings, questions: business?.questions ?? [],
      ...(run.unlockedAt && run.report ? { report: run.report, prototype: run.prototype } : {}),
    })
  })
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
    await store.saveAnswers(run.id, body.answers.map((answer) => ({ ...answer, text: redact(answer.text), kind: "user_provided" })))
    return response({ saved: true })
  })
}

export function saveLead(request: Request, slug: string) {
  return endpoint("save lead", async ({ store, config, log }) => {
    const data = await input(request, LeadSchema)
    const run = await runBySlug(store, slug)
    const { allowed, freeProvider } = checkEmail(data.email)
    const redact = createRedactor(config)
    if (!allowed || redact(data.email) !== data.email) throw new ApiError(400, "invalid_email")
    const lead = {
      email: data.email, freeProvider, name: data.name && redact(data.name),
      company: data.company && redact(data.company), role: data.role && redact(data.role),
    }
    const { created } = await store.saveLead(run.id, lead)
    const webhook = config.XRAY_LEAD_WEBHOOK_URL
    if (created && webhook) {
      after(async () => {
        try {
          const result = await fetch(webhook, {
            method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5_000),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...lead, domain: run.domain, consent: true }),
          })
          if (!result.ok) log("lead webhook", new Error(`Webhook HTTP ${result.status}.`))
          await result.body?.cancel()
        } catch {
          log("lead webhook", new Error("Webhook delivery failed."))
        }
      })
    }
    return response({ unlocked: true })
  })
}

export function saveEvent(request: Request) {
  return endpoint("save event", async ({ store }) => {
    const { slug, type } = await input(request, EventInput)
    const run = await runBySlug(store, slug)
    const rateKey = `event:${run.id}:${type}`
    if (await store.rateHit(rateKey, 60, 5)) await store.addEvent(run.id, type)
    return response({ recorded: true }, 202)
  })
}
