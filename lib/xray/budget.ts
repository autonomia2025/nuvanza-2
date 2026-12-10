import type { XrayConfig } from "./config"
import type { StageName } from "./schemas"

export class BudgetExceeded extends Error {
  constructor() {
    super("Budget exhausted.")
    this.name = "BudgetExceeded"
  }
}

export interface ModelPrice {
  input: number
  output: number
  request: number
}

export function worstCaseUsd(inputTokens: number, maxTokens: number, price: ModelPrice, searchFee = 0) {
  return Math.ceil((inputTokens * price.input + maxTokens * price.output + price.request + searchFee) * 1.25 * 1e6) / 1e6
}

export function budgetWindows(config: XrayConfig, now = new Date()) {
  return [
    { since: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString(), limit: config.XRAY_DAILY_BUDGET_USD },
    { since: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(), limit: config.XRAY_MONTHLY_BUDGET_USD },
  ]
}

export async function checkAdmission(store: { spendSince(since: string): Promise<number> }, config: XrayConfig) {
  const windows = budgetWindows(config)
  const spend = await Promise.all(windows.map(({ since }) => store.spendSince(since)))
  if (windows.some(({ limit }, index) => spend[index] + config.XRAY_RUN_BUDGET_USD > limit)) {
    throw new BudgetExceeded()
  }
}

type Reservation = { stage: StageName; amount: number }

export class BudgetLedger {
  private readonly holds = new Set<Reservation>()
  private readonly spent = new Map<StageName, number>()

  constructor(private readonly cap: number, private readonly stageCaps: Partial<Record<StageName, number>>) {}

  get actualUsd() {
    return [...this.spent.values()].reduce((sum, amount) => sum + amount, 0)
  }

  get reservedUsd() {
    return [...this.holds].reduce((sum, { amount }) => sum + amount, 0)
  }

  reserve(stage: StageName, amount: number) {
    const cap = this.stageCaps[stage] ?? this.cap
    const stageHeld = [...this.holds].reduce((sum, hold) => sum + (hold.stage === stage ? hold.amount : 0), 0)
    if (!Number.isFinite(amount) || amount < 0 ||
        this.actualUsd + this.reservedUsd + amount > this.cap + 1e-10 ||
        (this.spent.get(stage) ?? 0) + stageHeld + amount > cap + 1e-10) {
      throw new BudgetExceeded()
    }
    const reservation = { stage, amount }
    this.holds.add(reservation)
    return reservation
  }

  settle(reservation: Reservation, actualUsd: number) {
    if (!Number.isFinite(actualUsd) || actualUsd < 0 || !this.holds.delete(reservation)) {
      throw new Error("Invalid budget settlement.")
    }
    this.spent.set(reservation.stage, (this.spent.get(reservation.stage) ?? 0) + actualUsd)
  }
}
