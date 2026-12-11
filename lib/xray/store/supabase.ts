import { createClient } from "@supabase/supabase-js"
import { BudgetExceeded } from "../budget"
import { createRedactor } from "../log"
import type { XrayConfig } from "../config"
import type { Usage } from "../openrouter"
import { PrototypeConfigSchema, ReportSchema, StageNameSchema, type StageName } from "../schemas"
import { StoreError, type Answer, type Attempt, type ConversionEvent, type FollowupIntent, type LeadInput, type NewRun, type PlanDeliveryStatus, type PlanFollowup, type Run, type Stage,
  type Store, type StoredSource, type TerminalStatus, type ContactRequest } from "./index"

type RunRow = {
  id: string
  company_id: string
  companies: { domain: string }
  slug: string
  status: Run["status"]
  target_url: string
  budget_usd: number
  cost_usd: number
  ip_hash: string | null
  user_context: Run["userContext"]
  lead_id: string | null
  reused_from: string | null
  deadline_at: string
  created_at: string
  expires_at: string
  unlocked_at: string | null
  completed_at: string | null
  started_at: string | null
  report: unknown
  prototype_configs: { config: unknown } | null
}

function decodeRun(row: RunRow): Run {
  return {
    id: row.id, companyId: row.company_id, domain: row.companies.domain, slug: row.slug, status: row.status,
    targetUrl: row.target_url, budgetUsd: Number(row.budget_usd), costUsd: Number(row.cost_usd), ipHash: row.ip_hash,
    userContext: row.user_context, answers: (row.user_context.answers ?? []) as Answer[], leadId: row.lead_id,
    reusedFrom: row.reused_from, createdAt: row.created_at, expiresAt: row.expires_at, deadlineAt: row.deadline_at,
    unlockedAt: row.unlocked_at, completedAt: row.completed_at ?? undefined, startedAt: row.started_at ?? undefined,
    report: ReportSchema.safeParse(row.report).data, prototype: PrototypeConfigSchema.safeParse(row.prototype_configs?.config).data,
  }
}

const runSelect = "*, companies!inner(domain), prototype_configs(config)"

export class SupabaseStore implements Store {
  private readonly db
  private readonly redact

  constructor(config: XrayConfig) {
    if (typeof window !== "undefined") throw new StoreError("server-only client")
    if (!config.SUPABASE_URL || !config.SUPABASE_SECRET_KEY) throw new StoreError("configuration")
    this.redact = createRedactor(config)
    this.db = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, {
        ...init, redirect: "error", cache: "no-store",
        signal: AbortSignal.any([AbortSignal.timeout(10_000), ...(init?.signal ? [init.signal] : [])]),
      }) },
    })
  }

  private checked<T>({ data, error }: { data: T; error: { code?: string; message?: string } | null }, action: string): T {
    if (error) {
      console.error("[xray] Supabase", action, this.redact(error.code ?? "unknown"), this.redact(error.message ?? "").slice(0, 300))
      throw new StoreError(action)
    }
    return data
  }

  async spendSince(iso: string) {
    return Number(this.checked(await this.db.rpc("xray_spend_since", { ts: iso }), "spend"))
  }

  async rateHit(key: string, seconds: number, max: number) {
    return Boolean(this.checked(await this.db.rpc("xray_rate_hit", { key, window_seconds: seconds, max }), "rate limit"))
  }

  async rateAvailable(key: string, seconds: number, max: number) {
    const row = this.checked(await this.db.from("rate_limits").select("hits").eq("key", key)
      .gt("window_started_at", new Date(Date.now() - seconds * 1_000).toISOString()).maybeSingle(), "quota lookup")
    return !row || row.hits < max
  }

  async findRecentRun(domain: string, days: number) {
    const row = this.checked(await this.db.from("research_runs").select("id,created_at,companies!inner(domain)")
      .eq("companies.domain", domain).eq("status", "completed").is("reused_from", null)
      .gte("created_at", new Date(Date.now() - days * 86_400_000).toISOString()).gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }).limit(1).maybeSingle(), "cache lookup")
    return row ? { id: row.id, createdAt: row.created_at } : undefined
  }

  async createRun(input: NewRun) {
    const id = this.checked(await this.db.rpc("xray_create_run", { p: input }), "create run")
    if (!id) throw new BudgetExceeded()
    const run = await this.getRun(id)
    if (!run) throw new StoreError("new run lookup")
    return run
  }

  private async lookup(column: "id" | "slug", value: string) {
    const row = this.checked(await this.db.from("research_runs").select(runSelect).eq(column, value).maybeSingle(), "run lookup")
    return row ? decodeRun(row as unknown as RunRow) : undefined
  }

  getRun(id: string) { return this.lookup("id", id) }
  getRunBySlug(slug: string) { return this.lookup("slug", slug) }

  async startRun(id: string) {
    this.checked(await this.db.from("research_runs").update({ status: "running", started_at: new Date().toISOString() })
      .eq("id", id).eq("status", "queued"), "start run")
  }

  async finishRun(id: string, status: TerminalStatus, artifacts?: Pick<Run, "report" | "prototype">) {
    this.checked(await this.db.rpc("xray_finish_run", {
      p_run: id, p_status: status, p_report: artifacts?.report ?? null, p_proto: artifacts?.prototype ?? null,
    }), "finish run")
  }

  async getStages(id: string, names?: readonly StageName[]) {
    let query = this.db.from("research_stages").select("*").eq("run_id", id)
    if (names) query = query.in("name", [...names])
    const rows = this.checked(await query, "read stages")
    return (rows ?? []).map((row): Stage => ({
      name: row.name, status: row.status, output: row.output ?? undefined, startedAt: row.started_at ?? undefined,
      completedAt: row.completed_at ?? undefined, model: row.model ?? undefined, provider: row.provider ?? undefined,
      inputTokens: row.input_tokens ?? undefined, outputTokens: row.output_tokens ?? undefined, costUsd: Number(row.cost_usd),
      searches: row.searches, tools: row.tools, durationMs: row.duration_ms ?? undefined, attempts: row.attempts, error: row.error ?? undefined,
    })).sort((a, b) => StageNameSchema.options.indexOf(a.name) - StageNameSchema.options.indexOf(b.name))
  }

  async beginStage(id: string, name: StageName, owner: string) {
    return Boolean(this.checked(await this.db.rpc("xray_begin_stage", { p_run: id, p_stage: name, p_owner: owner }), "claim stage"))
  }

  async saveStage(id: string, stage: Stage, sources: StoredSource[] = []) {
    this.checked(await this.db.rpc("xray_save_stage", { p_run: id, p_stage: stage, p_sources: sources }), "save stage")
  }

  async listSources(id: string) {
    const rows = this.checked(await this.db.from("sources").select("id,url,title,origin,retrieved_at,excerpt").eq("run_id", id), "read sources")
    return (rows ?? []).map((row): StoredSource => ({
      id: row.id, url: row.url, title: row.title, origin: row.origin,
      retrievedAt: new Date(row.retrieved_at).toISOString(), excerpt: row.excerpt ?? undefined,
    }))
  }

  async listAttempts(id: string, name?: StageName) {
    let query = this.db.from("usage_events").select("*").eq("run_id", id).order("created_at").order("id")
    if (name) query = query.eq("stage_name", name)
    const rows = this.checked(await query, "read attempts")
    return (rows ?? []).map((row): Attempt => ({
      ...row.details, id: row.id, name: row.stage_name, model: row.model, outcome: row.outcome,
      reservedUsd: Number(row.reserved_usd), costUsd: row.cost_reported ? Number(row.cost_usd) : undefined,
      searches: row.details?.searches ?? 0,
    }))
  }

  async reserveAttempt(id: string, name: StageName, model: string, amount: number, stageCap: number) {
    const result = this.checked(await this.db.rpc("xray_reserve_attempt", {
      p_run: id, p_stage: name, p_model: model, p_amount: amount, p_cap: stageCap,
    }), "reserve attempt")
    if (result === "budget") throw new BudgetExceeded()
    if (result === "inactive" || result === "attempt_limit" || !result) throw new StoreError("inactive or exhausted attempt")
    return String(result)
  }

  async settleAttempt(id: string, usage: Usage, outcome: Exclude<Attempt["outcome"], "pending">) {
    this.checked(await this.db.rpc("xray_settle_attempt", { p_id: id, p_use: usage, p_outcome: outcome }), "settle attempt")
  }

  async saveAnswers(id: string, answers: Answer[]) {
    this.checked(await this.db.from("research_runs").update({ user_context: { answers } }).eq("id", id), "save answers")
  }

  async saveLead(id: string, input: LeadInput) {
    return { created: Boolean(this.checked(await this.db.rpc("xray_save_lead", { p_run: id, p_lead: input }), "save lead")) }
  }

  async saveFollowup(domain: string, input: LeadInput, runId?: string, intent: FollowupIntent = "contact", plan?: PlanFollowup) {
    return Boolean(this.checked(await this.db.rpc(plan ? "xray_save_followup_v2" : "xray_save_followup", {
      p_domain: domain, p_run: runId ?? null, p_lead: { ...input, intent: runId ? intent : "capacity", ...plan },
    }), "save followup"))
  }

  async getPlanDelivery(runId: string, receipt: string) {
    const row = this.checked(await this.db.from("xray_followups").select("plan_delivery_status")
      .eq("run_id", runId).eq("id", receipt).maybeSingle(), "read plan delivery")
    return (row?.plan_delivery_status ?? undefined) as PlanDeliveryStatus | undefined
  }

  async finishPlanDelivery(runId: string, receipt: string, status: Exclude<PlanDeliveryStatus, "pending">) {
    this.checked(await this.db.rpc("xray_finish_plan_delivery", { p_run: runId, p_receipt: receipt, p_status: status }), "finish plan delivery")
  }

  async saveContactRequest(input: ContactRequest) {
    this.checked(await this.db.from("contact_requests").insert({
      name: input.name, company: input.company, email: input.email, message: input.message, free_provider: input.freeProvider,
    }), "save contact request")
  }

  async addEvent(id: string, type: ConversionEvent) {
    this.checked(await this.db.from("conversion_events").insert({ run_id: id, type }), "save event")
  }
}
