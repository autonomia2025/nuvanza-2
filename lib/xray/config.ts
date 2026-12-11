import { z } from "zod"

const budgets = { business: 0.04, competitive: 0.06, industry: 0.06, opportunities: 0.23, solutions: 0.28, quality: 0.24, compose: 0.04 }
const tokens = { business: 2_600, competitive: 2_000, industry: 2_600, opportunities: 4_000, solutions: 5_000, quality: 6_000, compose: 1_200 }
const llmStage = z.enum(["business", "competitive", "industry", "opportunities", "solutions", "quality", "compose"])
const positive = z.coerce.number().finite().positive()
const integer = (max: number) => z.coerce.number().int().min(1).max(max)
const model = z.string().trim().min(1).max(160).regex(/^[\w.-]+\/[\w.-]+$/)
const url = z.url({ protocol: /^https?$/ }).refine((value) => {
  const parsed = new URL(value)
  return !parsed.username && !parsed.password
})
const schema = z.object({
  OPENROUTER_API_KEY: z.string().optional(),
  SUPABASE_URL: url.optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  XRAY_MODEL_FAST: model.default("openai/gpt-6-luna"),
  XRAY_MODEL_SMART: model.default("openai/gpt-6.2-sol"),
  XRAY_MODEL_REVIEW: model.default("openai/gpt-6.2-sol"),
  XRAY_MODEL_FALLBACK_FAST: z.union([model, z.literal("off")]).default("deepseek/deepseek-v4.1-flash"),
  XRAY_SEARCH_ENGINE: z.enum(["exa", "parallel"]).default("exa"),
  XRAY_SEARCH_MODE: z.literal("fast").default("fast"),
  XRAY_RUN_BUDGET_USD: positive.max(0.99).default(0.8),
  XRAY_STAGE_BUDGETS: z.string().default("{}"),
  XRAY_STAGE_MAX_TOKENS: z.string().default("{}"),
  XRAY_DAILY_BUDGET_USD: positive.default(10),
  XRAY_MONTHLY_BUDGET_USD: positive.default(150),
  XRAY_MAX_SEARCH_RESULTS: integer(5).default(5),
  XRAY_MAX_FETCH_PAGES: integer(5).default(5),
  XRAY_RUN_TIMEOUT_S: integer(240).default(240),
  XRAY_CACHE_DAYS: integer(365).default(14),
  XRAY_MAX_RUNS_PER_IP_DAY: integer(1000).default(3),
  XRAY_EXECUTOR: z.enum(["inline", "workflow"]).default("inline"),
  XRAY_STORE: z.enum(["memory", "supabase"]).optional(),
  XRAY_BOOKING_URL: url.optional(),
  XRAY_LEAD_WEBHOOK_URL: url.optional(),
  XRAY_INTERNAL_TOKEN: z.string().optional(),
  XRAY_IP_HASH_SALT: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().max(200).optional(),
  NOTIFY_EMAIL_TO: z.email().optional(),
})

export function parseConfig(env: Record<string, string | undefined> = process.env) {
  const result = schema.safeParse(Object.fromEntries(Object.entries(env).filter(([, value]) => value?.trim())))
  if (!result.success) throw new Error(`Invalid X-Ray configuration: ${result.error.issues.map(({ path }) => path.join(".")).join(", ")}.`)
  const config = result.data
  function overrides(key: "XRAY_STAGE_BUDGETS" | "XRAY_STAGE_MAX_TOKENS", valueSchema: z.ZodType<number>) {
    try {
      return z.partialRecord(llmStage, valueSchema).parse(JSON.parse(config[key]))
    } catch {
      throw new Error(`Invalid X-Ray configuration: ${key}.`)
    }
  }
  const store = config.XRAY_STORE ?? (config.SUPABASE_URL ? "supabase" : "memory")
  // In-memory budgets and rate limits reset per serverless instance, so they cannot protect the API on Vercel.
  if (store === "memory" && env.VERCEL) {
    throw new Error("X-Ray on Vercel requires Supabase storage for durable budgets and rate limits.")
  }
  if (store === "supabase" && (!config.SUPABASE_URL || !config.SUPABASE_SECRET_KEY)) {
    throw new Error("Supabase store requires its server URL and secret key.")
  }
  return {
    ...config,
    XRAY_STORE: store,
    stageBudgets: { ...budgets, ...overrides("XRAY_STAGE_BUDGETS", z.number().positive().max(0.99)) } as typeof budgets,
    stageMaxTokens: { ...tokens, ...overrides("XRAY_STAGE_MAX_TOKENS", z.number().int().min(1).max(32_000)) } as typeof tokens,
    searchFee: config.XRAY_SEARCH_ENGINE === "exa" ? 0.007 : 0.001,
  }
}

export type XrayConfig = ReturnType<typeof parseConfig>
