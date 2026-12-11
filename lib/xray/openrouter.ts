import { setTimeout as delay } from "node:timers/promises"
import { z } from "zod"
import { worstCaseUsd, type ModelPrice } from "./budget"
import type { XrayConfig } from "./config"
import { createRedactor } from "./log"

type JsonSchema = {
  type?: string | string[]
  format?: string
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  anyOf?: JsonSchema[]
  oneOf?: JsonSchema[]
  const?: unknown
  enum?: unknown[]
  additionalProperties?: unknown
  $schema?: string
}

export function strictFormat(schema: z.ZodType) {
  const original = z.toJSONSchema(schema, { target: "draft-7" }) as JsonSchema
  function strict(node: JsonSchema): JsonSchema {
    // `format` (e.g. "uri") makes OpenAI reject strict schemas when web search is on; Zod still validates it.
    const { $schema, oneOf, anyOf, format: _format, ...fields } = node
    const rest: JsonSchema = fields
    if (node.items) rest.items = strict(node.items)
    if (anyOf || oneOf) rest.anyOf = (anyOf ?? oneOf ?? []).map(strict)
    if (node.type === "object") {
      rest.properties = Object.fromEntries(Object.entries(node.properties ?? {}).map(([key, value]) => [
        key, node.required?.includes(key) ? strict(value) : { anyOf: [strict(value), { type: "null" }] },
      ]))
      rest.required = Object.keys(rest.properties)
      rest.additionalProperties = false
    }
    return rest
  }

  function restore(value: unknown, node: JsonSchema): unknown {
    const branches = node.anyOf ?? node.oneOf
    if (branches) {
      const branch = branches.find((candidate) => {
        if (candidate.type !== "object" || !value || typeof value !== "object") return false
        return Object.entries(candidate.properties ?? {}).every(([key, child]) => {
          const literal = child.const ?? (child.enum?.length === 1 ? child.enum[0] : undefined)
          return literal === undefined || (value as Record<string, unknown>)[key] === literal
        })
      })
      if (branch) return restore(value, branch)
    }
    if (node.items && Array.isArray(value)) {
      const items = node.items
      return value.map((item) => restore(item, items))
    }
    if (value && typeof value === "object" && !Array.isArray(value) && node.properties) {
      return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
        const child = node.properties?.[key]
        if (child && item === null && !node.required?.includes(key)) return []
        return [[key, child ? restore(item, child) : item]]
      }))
    }
    return value
  }

  return { schema: strict(original), restore: (value: unknown) => restore(value, original) }
}

export interface Citation { url: string; title?: string; content?: string }

export interface Usage {
  generationId?: string
  model: string
  provider?: string
  inputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  cachedTokens?: number
  costUsd?: number
  costDetails?: Record<string, number | null>
  searches: number
}

export interface CompletionOptions<T> {
  name: string
  schema: z.ZodType<T>
  models: string[]
  system: string
  prompt: string
  maxTokens: number
  search?: boolean
  signal: AbortSignal
  maxAttempts?: number
  reserve(amount: number): Promise<string>
  settle(id: string, usage: Usage, outcome: "ok" | "invalid" | "rejected" | "uncertain"): Promise<void>
  recoverInvalid?(raw: unknown): T | undefined
}

export interface Llm {
  complete<T>(options: CompletionOptions<T>): Promise<{ output: T; citations: Citation[] }>
}

export class CompletionFailure extends Error {
  constructor(message: string, readonly retryable = false, readonly waitMs = 0) {
    super(message)
    this.name = "CompletionFailure"
  }
}

const number = z.number().finite().nonnegative()
const count = number.int()
const responseSchema = z.object({
  id: z.string().optional(),
  model: z.string().optional(),
  provider: z.string().optional(),
  usage: z.object({
    prompt_tokens: count.optional(),
    completion_tokens: count.optional(),
    prompt_tokens_details: z.object({ cached_tokens: count.nullish() }).nullish(),
    completion_tokens_details: z.object({ reasoning_tokens: count.nullish() }).nullish(),
    cost: number.nullish(),
    cost_details: z.record(z.string(), z.union([z.number().finite(), z.null()])).nullish(),
    server_tool_use_details: z.object({ web_search_requests: count.nullish() }).nullish(),
  }).nullish(),
  choices: z.array(z.object({
    finish_reason: z.string().nullish(),
    message: z.object({
      content: z.string().nullish(),
      annotations: z.array(z.unknown()).nullish(),
    }).nullish(),
  })).optional(),
})
const annotation = z.object({
  type: z.literal("url_citation"),
  url_citation: z.object({ url: z.string(), title: z.string().nullish(), content: z.string().nullish() }),
})
const price = z.union([number, z.string().regex(/^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i)]).transform(Number).pipe(number)
const catalogSchema = z.object({ data: z.array(z.object({ id: z.string(), pricing: z.unknown(), supported_parameters: z.array(z.string()).nullish() })) })
const pricingSchema = z.object({ prompt: price, completion: price, request: price.optional() })
const base = "https://openrouter.ai/api/v1"

function retryAfter(header: string | null) {
  if (!header) return 500
  const seconds = Number(header)
  const time = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(header) - Date.now()
  return Number.isFinite(time) ? Math.max(0, Math.min(2_147_483_647, time)) : 500
}

export class OpenRouter implements Llm {
  private prices?: { expires: number; pending: Promise<Map<string, ModelPrice>> }
  private readonly redact: (value: string) => string

  constructor(private readonly config: XrayConfig, private readonly fetcher: typeof fetch = fetch) {
    this.redact = createRedactor(config)
  }

  private headers() {
    if (!this.config.OPENROUTER_API_KEY) throw new CompletionFailure("OpenRouter is not configured.")
    return {
      Authorization: `Bearer ${this.config.OPENROUTER_API_KEY}`,
      "HTTP-Referer": "https://nuvanza.cl",
      "X-Title": "Nuvanza X-Ray",
      "Content-Type": "application/json",
    }
  }

  /** Parameters each catalog model accepts; with require_parameters, sending an unsupported one excludes the model. */
  private params = new Map<string, Set<string>>()

  private async loadPrices(signal: AbortSignal) {
    if (!this.prices || this.prices.expires <= Date.now()) {
      const pending = (async () => {
        const response = await this.fetcher(`${base}/models`, {
          headers: this.headers(), redirect: "error", cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        })
        if (!response.ok) throw new CompletionFailure(`OpenRouter catalog HTTP ${response.status}.`)
        const catalog = catalogSchema.parse(await response.json())
        const prices = new Map<string, ModelPrice>()
        for (const entry of catalog.data) {
          const parsed = pricingSchema.safeParse(entry.pricing)
          if (parsed.success) {
            prices.set(entry.id, { input: parsed.data.prompt, output: parsed.data.completion, request: parsed.data.request ?? 0 })
            this.params.set(entry.id, new Set(entry.supported_parameters ?? []))
          }
        }
        return prices
      })()
      this.prices = { expires: Date.now() + 3_600_000, pending }
      void pending.catch(() => {
        if (this.prices?.pending === pending) this.prices = undefined
      })
    }
    try {
      return await this.prices.pending
    } catch (error) {
      if (error instanceof CompletionFailure) throw error
      throw new CompletionFailure("OpenRouter model pricing is unavailable.")
    }
  }

  async complete<T>(options: CompletionOptions<T>) {
    const maxAttempts = options.maxAttempts ?? 2
    if (maxAttempts < 1) throw new CompletionFailure("OpenRouter attempt limit reached.")
    const headers = this.headers()
    const format = strictFormat(options.schema)
    const prices = await this.loadPrices(options.signal)
    const primary = prices.get(options.models[0])
    if (!primary) throw new CompletionFailure("OpenRouter pricing is unavailable for the primary model.")
    // Fallback models must accept every parameter we send; web search needs `tools`.
    const accepts = (id: string, name: string) => this.params.get(id)?.has(name) ?? false
    const models = [...new Set(options.models)].filter((id) => prices.has(id))
      .filter((id, index) => index === 0 || ((!options.search || accepts(id, "tools")) && accepts(id, "structured_outputs")))
    const useTemperature = models.every((id) => accepts(id, "temperature"))
    const ceiling = models.reduce((max, model) => {
      const current = prices.get(model) ?? primary
      return { input: Math.max(max.input, current.input), output: Math.max(max.output, current.output), request: Math.max(max.request, current.request) }
    }, primary)
    const schemaTokens = Math.ceil(Buffer.byteLength(JSON.stringify(format.schema)) / 3)
    let correction = ""
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      options.signal.throwIfAborted()
      const messages = [
        { role: "system", content: options.system },
        { role: "user", content: options.prompt + correction },
      ]
      const promptTokens = Math.ceil(Buffer.byteLength(JSON.stringify(messages)) / 3) + schemaTokens + 128
      // One bounded tool call can cause a second upstream turn with the original prompt and retrieved excerpts.
      const results = this.config.XRAY_MAX_SEARCH_RESULTS
      const turns = options.search ? 2 : 1
      const toolInput = options.search ? Math.ceil(results * 2_500 * 4 / 3) + options.maxTokens : 0
      const amount = worstCaseUsd(promptTokens * turns + toolInput, options.maxTokens * turns,
        { ...ceiling, request: ceiling.request * turns }, options.search ? this.config.searchFee : 0)
      const reservation = await options.reserve(amount)
      let usage: Usage = { model: options.models[0], searches: 0 }
      let outcome: Parameters<typeof options.settle>[2] = "uncertain"
      let failure: CompletionFailure
      let raw: unknown
      let citations: Citation[] = []
      try {
        const body = JSON.stringify({
            model: models[0],
            ...(models.length > 1 ? { models } : {}),
            messages,
            provider: {
              require_parameters: true,
              max_price: { prompt: ceiling.input * 1e6, completion: ceiling.output * 1e6, request: ceiling.request },
            },
            response_format: { type: "json_schema", json_schema: { name: options.name, strict: true, schema: format.schema } },
            max_tokens: options.maxTokens,
            ...(useTemperature ? { temperature: 0.2 } : {}),
            ...(options.search ? {
              tools: [{ type: "openrouter:web_search", parameters: {
                engine: this.config.XRAY_SEARCH_ENGINE, mode: this.config.XRAY_SEARCH_MODE,
                max_results: results, max_total_results: results, max_uses: 1, max_characters: 2_500,
              } }],
              max_tool_calls: 1,
            } : {}),
          })
        if (process.env.XRAY_DEBUG_DUMP_DIR && process.env.NODE_ENV !== "production") {
          const { writeFile } = await import("node:fs/promises")
          await writeFile(`${process.env.XRAY_DEBUG_DUMP_DIR}/${options.name}-${attempt}.json`, body).catch(() => undefined)
        }
        const response = await this.fetcher(`${base}/chat/completions`, {
          method: "POST", headers, redirect: "error", cache: "no-store",
          signal: AbortSignal.any([options.signal, AbortSignal.timeout(60_000)]),
          body,
        })
        if (!response.ok) {
          outcome = response.status < 500 ? "rejected" : "uncertain"
          if (process.env.XRAY_DEBUG_LLM === "1" && process.env.NODE_ENV !== "production") {
            console.error("[xray:debug]", options.name, "HTTP", response.status, this.redact((await response.clone().text()).slice(0, 600)))
          }
          await response.body?.cancel().catch(() => undefined)
          throw new CompletionFailure(`OpenRouter completion HTTP ${response.status}.`,
            response.status === 429 || response.status >= 500, retryAfter(response.headers.get("retry-after")))
        }
        const envelope = responseSchema.safeParse(await response.json().catch(() => undefined))
        if (!envelope.success) throw new CompletionFailure("OpenRouter returned an invalid response envelope.", true)
        const result = envelope.data
        const reported = result.usage
        usage = {
          generationId: result.id && this.redact(result.id),
          model: this.redact(result.model ?? models[0]),
          provider: result.provider && this.redact(result.provider),
          inputTokens: reported?.prompt_tokens,
          outputTokens: reported?.completion_tokens,
          reasoningTokens: reported?.completion_tokens_details?.reasoning_tokens ?? undefined,
          cachedTokens: reported?.prompt_tokens_details?.cached_tokens ?? undefined,
          costUsd: reported?.cost ?? undefined,
          costDetails: reported?.cost_details ? Object.fromEntries(Object.entries(reported.cost_details)
            .map(([key, value]) => [this.redact(key), value])) : undefined,
          searches: reported?.server_tool_use_details?.web_search_requests ?? 0,
        }
        const message = result.choices?.[0]?.message
        if (options.search) {
          citations = (message?.annotations ?? []).flatMap((value) => {
            const parsed = annotation.safeParse(value)
            if (!parsed.success) return []
            const { url, title, content } = parsed.data.url_citation
            return [{ url: this.redact(url), title: title ? this.redact(title).slice(0, 160) : undefined,
              content: content ? this.redact(content).slice(0, 2_500) : undefined }]
          }).slice(0, results)
        }
        try {
          const content = message?.content
          if (!content) throw new Error("Missing content")
          raw = format.restore(JSON.parse(this.redact(content)))
        } catch {
          correction = "\nThe previous response was not valid JSON. Return a single JSON object."
        }
        const parsed = options.schema.safeParse(raw)
        if (parsed.success) {
          outcome = "ok"
          return { output: parsed.data, citations }
        }
        outcome = "invalid"
        if (process.env.XRAY_DEBUG_LLM === "1" && process.env.NODE_ENV !== "production") {
          console.error("[xray:debug]", options.name, usage.model, "finish:", result.choices?.[0]?.finish_reason,
            "content:", this.redact(String(message?.content ?? "")).slice(0, 600),
            "issues:", parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".")}: ${i.message}`).join(" | "))
        }
        if (raw !== undefined) {
          const issues = parsed.error.issues.slice(0, 12).map(({ path, code, message }) =>
            `${path.join(".").slice(0, 120)} (${code}): ${message.slice(0, 170)}`)
          correction = `\nCorrect these Zod validation errors: ${this.redact(issues.join(", "))}.`
        }
        if (attempt === maxAttempts) {
          const recovered = options.recoverInvalid?.(raw)
          if (recovered !== undefined) return { output: recovered, citations }
        }
        throw new CompletionFailure("OpenRouter returned invalid structured output.", true)
      } catch (error) {
        failure = error instanceof CompletionFailure ? error : new CompletionFailure("OpenRouter completion transport failed.", true, 500)
      } finally {
        await options.settle(reservation, usage, outcome)
      }
      options.signal.throwIfAborted()
      if (!failure.retryable || attempt === maxAttempts) throw failure
      if (failure.waitMs) await delay(failure.waitMs, undefined, { signal: options.signal })
    }
    throw new CompletionFailure("OpenRouter attempt limit reached.")
  }
}
