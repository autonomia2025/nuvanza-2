import { describe, expect, it } from "vitest"
import { BudgetExceeded, BudgetLedger, checkAdmission, worstCaseUsd } from "./budget"
import { parseConfig } from "./config"
import { MemoryStore } from "./store/memory"

describe("X-Ray budget", () => {
  it("holds simultaneous reservations and releases unused amounts after settlement", () => {
    const ledger = new BudgetLedger(0.8, { competitive: 0.4 })
    const search = ledger.reserve("competitive", 0.35)
    const industry = ledger.reserve("industry", 0.4)
    expect(ledger.reservedUsd).toBeCloseTo(0.75)
    expect(() => ledger.reserve("opportunities", 0.1)).toThrow(BudgetExceeded)
    expect(() => ledger.reserve("competitive", 0.06)).toThrow(BudgetExceeded)
    ledger.settle(search, 0.1)
    expect(ledger.actualUsd).toBeCloseTo(0.1)
    expect(ledger.reserve("competitive", 0.25)).toBeDefined()
    ledger.settle(industry, 0.05)
    expect(ledger.actualUsd).toBeCloseTo(0.15)
    expect(() => ledger.settle(industry, 0.05)).toThrow("Invalid budget settlement")
    expect(() => ledger.reserve("quality", Number.NaN)).toThrow(BudgetExceeded)
  })

  it("applies both token prices, the tool fee, and a 25% safety margin", () => {
    expect(worstCaseUsd(10_000, 2_000, { input: 0.000002, output: 0.00001, request: 0 }, 0.007)).toBe(0.05875)
  })

  it("checks UTC spending and atomically limits overlapping admissions", async () => {
    const config = parseConfig({ XRAY_DAILY_BUDGET_USD: "1" })
    const store = new MemoryStore()
    const create = (slug: string) => store.createRun({ slug, domain: "empresa.cl", targetUrl: "https://empresa.cl",
      ipHash: null, budgetUsd: 0.8, timeoutSeconds: 240, cacheDays: 14, dailyLimit: 1, monthlyLimit: 150 })
    const results = await Promise.allSettled([create("a"), create("b")])
    expect(results.map(({ status }) => status)).toEqual(["fulfilled", "rejected"])
    const run = await store.getRunBySlug("a")
    await store.startRun(run!.id)
    const reservation = await store.reserveAttempt(run!.id, "business", "mock", 0.5, 0.6)
    await store.settleAttempt(reservation, { model: "mock", searches: 1 }, "uncertain")
    await store.finishRun(run!.id, "failed")
    await expect(checkAdmission(store, config)).rejects.toThrow(BudgetExceeded)
  })
})

describe("X-Ray storage on Vercel", () => {
  it("refuses per-instance memory storage, whose limits would not hold across instances", () => {
    expect(() => parseConfig({ VERCEL: "1" })).toThrow(/requires Supabase/)
    expect(parseConfig({ VERCEL: "1", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "test" }).XRAY_STORE).toBe("supabase")
    expect(parseConfig({}).XRAY_STORE).toBe("memory")
  })
})
