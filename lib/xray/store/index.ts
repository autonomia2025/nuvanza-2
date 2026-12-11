import type { ResearchRun, ResearchStage, RunStatus, Source, StageName, Report, PrototypeConfig } from "../schemas"
import type { Usage } from "../openrouter"

export class StoreError extends Error {
  constructor(operation: string) {
    super(`X-Ray persistence failed (${operation}).`)
    this.name = "StoreError"
  }
}

export type Answer = { questionId: string; text: string; kind: "user_provided" }
export type LeadInput = { email: string; name?: string; company?: string; role?: string; freeProvider: boolean }
export type ContactRequest = { name: string; company: string; email: string; message: string; freeProvider: boolean }
export type FollowupIntent = "contact" | "report_email"
export type ConversionEvent = "report_unlocked" | "lead_submitted" | "contact_requested" | "report_email_requested" | "booking_clicked" | "booking_completed"
  | "report_opened" | "demo_opened" | "shared" | "report_email_sent" | "report_email_failed" | "plan_downloaded" | "marketing_consent_given"
export type ProspectContext = {
  researchId: string
  slug: string
  domain: string
  company: string
  market: string | null
  opportunities: { id: string; title: string }[]
  firstInitiative: { id: string; title: string } | null
  bookingOffered: boolean
}
export type PlanFollowup = {
  receipt: string
  marketingConsent: boolean
  consentVersion: string
  prospectContext: ProspectContext
}
export type PlanDeliveryStatus = "pending" | "sent" | "failed"
export type StoredSource = Source & { excerpt?: string }
export type Run = ResearchRun & {
  domain: string
  targetUrl: string
  deadlineAt: string
  startedAt?: string
  completedAt?: string
  answers: Answer[]
  report?: Report
  prototype?: PrototypeConfig
}
export type Stage = ResearchStage & { output?: unknown; startedAt?: string; completedAt?: string; searches: number }
export type Attempt = Usage & {
  id: string
  name: StageName
  reservedUsd: number
  outcome: "pending" | "ok" | "invalid" | "rejected" | "uncertain"
}
export type NewRun = {
  slug: string
  domain: string
  targetUrl: string
  ipHash: string | null
  reusedFrom?: string
  budgetUsd: number
  timeoutSeconds: number
  cacheDays: number
  dailyLimit: number
  monthlyLimit: number
}
export type TerminalStatus = Exclude<RunStatus, "queued" | "running">

export interface Store {
  spendSince(iso: string): Promise<number>
  rateHit(key: string, seconds: number, max: number): Promise<boolean>
  rateAvailable(key: string, seconds: number, max: number): Promise<boolean>
  findRecentRun(domain: string, days: number): Promise<Pick<Run, "id" | "createdAt"> | undefined>
  createRun(input: NewRun): Promise<Run>
  getRun(id: string): Promise<Run | undefined>
  getRunBySlug(slug: string): Promise<Run | undefined>
  startRun(id: string): Promise<void>
  finishRun(id: string, status: TerminalStatus, artifacts?: { report: Report; prototype?: PrototypeConfig }): Promise<void>
  getStages(id: string, names?: readonly StageName[]): Promise<Stage[]>
  beginStage(id: string, name: StageName, owner: string): Promise<boolean>
  saveStage(id: string, stage: Stage, sources?: StoredSource[]): Promise<void>
  listSources(id: string): Promise<StoredSource[]>
  listAttempts(id: string, name?: StageName): Promise<Attempt[]>
  reserveAttempt(id: string, name: StageName, model: string, amount: number, stageCap: number): Promise<string>
  settleAttempt(id: string, usage: Usage, outcome: Exclude<Attempt["outcome"], "pending">): Promise<void>
  saveAnswers(id: string, answers: Answer[]): Promise<void>
  saveLead(id: string, input: LeadInput): Promise<{ created: boolean }>
  saveFollowup(domain: string, input: LeadInput, runId?: string, intent?: FollowupIntent, plan?: PlanFollowup): Promise<boolean>
  getPlanDelivery(runId: string, receipt: string): Promise<PlanDeliveryStatus | undefined>
  finishPlanDelivery(runId: string, receipt: string, status: Exclude<PlanDeliveryStatus, "pending">): Promise<void>
  saveContactRequest(input: ContactRequest): Promise<void>
  addEvent(id: string, type: ConversionEvent): Promise<void>
}

export const publicStages = ["fetch_site", "business", "competitive", "industry", "technology"] as const
