import { existsSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { checkAdmission } from "../lib/xray/budget"
import { createSlug } from "../lib/xray/api-input"
import { parseConfig } from "../lib/xray/config"
import { createRedactor, makeLogger } from "../lib/xray/log"
import { OpenRouter } from "../lib/xray/openrouter"
import { prepareTarget, runPipeline } from "../lib/xray/pipeline"
import { MemoryStore } from "../lib/xray/store/memory"

async function main() {
  const [url, flag, value, ...extra] = process.argv.slice(2)
  if (!url || extra.length || (flag !== undefined && (flag !== "--store" || value !== "memory"))) {
    console.error("Usage: npx tsx scripts/xray-run.ts <url> [--store memory]")
    return 2
  }
  for (const name of [".env.local", ".env"]) {
    if (existsSync(name)) process.loadEnvFile(name)
  }
  const config = parseConfig({ ...process.env, XRAY_STORE: "memory", XRAY_EXECUTOR: "inline" })
  const log = makeLogger(config)
  if (!config.OPENROUTER_API_KEY) {
    console.error("Set OPENROUTER_API_KEY in the environment or .env.local.")
    return 2
  }

  let target
  try {
    if (createRedactor(config)(url) !== url) throw new Error("Website URL contains secret material.")
    target = prepareTarget(url)
  } catch {
    console.error("Enter a valid public website URL.")
    return 2
  }
  const start = Date.now()
  const store = new MemoryStore()
  await checkAdmission(store, config)
  const run = await store.createRun({
    slug: createSlug(), domain: target.registrableDomain, targetUrl: target.url, ipHash: null,
    budgetUsd: config.XRAY_RUN_BUDGET_USD, timeoutSeconds: config.XRAY_RUN_TIMEOUT_S,
    cacheDays: config.XRAY_CACHE_DAYS, dailyLimit: config.XRAY_DAILY_BUDGET_USD, monthlyLimit: config.XRAY_MONTHLY_BUDGET_USD,
  })
  const result = await runPipeline(run.id, { config, store, llm: new OpenRouter(config), log })
  const [stages, sources, usage] = await Promise.all([
    store.getStages(run.id), store.listSources(run.id), store.listAttempts(run.id),
  ])
  let reportPath: string | null = null
  let writeFailed = false
  if (result?.report) {
    try {
      const directory = join("tmp", "xray")
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
      const path = join(directory, `${target.registrableDomain}-${timestamp}.json`)
      await writeFile(path, JSON.stringify({ report: result.report, prototype: result.prototype ?? null }, null, 2) + "\n", { encoding: "utf8", mode: 0o600, flag: "wx" })
      reportPath = path
    } catch {
      writeFailed = true
      console.error("Could not write the X-Ray report.")
    }
  }
  console.log(JSON.stringify({
    status: result?.status ?? "failed",
    durationMs: Date.now() - start,
    stages: stages.map((stage) => ({
      name: stage.name, status: stage.status, model: stage.model ?? null,
      tokens: { input: stage.inputTokens ?? 0, output: stage.outputTokens ?? 0 },
      costUsd: stage.costUsd, searches: stage.searches, durationMs: stage.durationMs ?? null,
      attempts: stage.attempts, ...(stage.error === "budget" ? { reason: "budget" } : {}),
    })),
    totalCostUsd: result?.costUsd ?? 0,
    unconfirmedCharges: usage.filter(({ costUsd, outcome }) => costUsd === undefined && outcome !== "rejected").length,
    sources: sources.length,
    reportPath,
  }, null, 2))
  return result?.status === "completed" && !writeFailed ? 0 : 1
}

void main().then((code) => {
  process.exitCode = code
}).catch(() => {
  console.error("X-Ray could not initialize the run. Check the CLI configuration and budget.")
  process.exitCode = 1
})
