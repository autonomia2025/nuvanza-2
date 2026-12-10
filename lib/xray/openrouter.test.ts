import { describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { parseConfig } from "./config"
import { OpenRouter, strictFormat } from "./openrouter"

const optionsSchema = z.strictObject({
  result: z.string(),
  note: z.string().optional(),
  entries: z.array(z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("one"), text: z.string().optional() }),
    z.strictObject({ type: z.literal("two"), value: z.number() }),
  ])),
})

function localClient(responses: Response[]) {
  const config = parseConfig({ OPENROUTER_API_KEY: "mock-placeholder" })
  const mockedFetch = vi.fn(async () => {
    const next = responses.shift()
    if (!next) throw new Error("Unexpected HTTP call")
    return next
  })
  return { client: new OpenRouter(config, mockedFetch as typeof fetch), mockedFetch, config }
}

const catalog = () => Response.json({ data: [
  { id: "openai/gpt-6-luna", pricing: { prompt: "0.0000001", completion: "0.0000005" } },
  { id: "deepseek/deepseek-v4.1-flash", pricing: { prompt: "0.00000005", completion: "0.0000002" } },
] })
const complete = (id: string, content: string) => Response.json({
  id, model: "openai/gpt-6-luna", provider: "Example provider",
  usage: { prompt_tokens: 100, completion_tokens: 50, cost: 0.009,
    prompt_tokens_details: { cached_tokens: 10 }, completion_tokens_details: { reasoning_tokens: 20 },
    cost_details: { upstream_inference_cost: 0.002 }, server_tool_use_details: { web_search_requests: 1 } },
  choices: [{ message: { content, annotations: [
    { type: "url_citation", url_citation: { url: "https://fuente.cl/", title: "Fuente", content: "Cita" } },
    { type: "other" },
  ] } }],
})

describe("OpenRouter client", () => {
  it("requires all object fields and restores nullable wire representations of optional fields", () => {
    const format = strictFormat(optionsSchema)
    expect(format.schema).toMatchObject({ required: ["result", "note", "entries"], additionalProperties: false,
      properties: { note: { anyOf: [{ type: "string" }, { type: "null" }] } } })
    const raw = { result: "ok", note: null, entries: [{ type: "one", text: null }] }
    expect(optionsSchema.parse(format.restore(raw))).toEqual({ result: "ok", entries: [{ type: "one" }] })
  })

  it("retries invalid output with the Zod issue and accounts for both generations", async () => {
    const { client, mockedFetch, config } = localClient([catalog(), complete("gen-1", '{"result":3}'),
      complete("gen-2", '{"result":"ok","note":null,"entries":[]}')])
    const reserve = vi.fn(async () => "reservation")
    const settle = vi.fn(async () => {})
    const result = await client.complete({
      name: "industry", schema: optionsSchema, models: [config.XRAY_MODEL_FAST, config.XRAY_MODEL_FALLBACK_FAST],
      system: "system", prompt: "prompt", signal: new AbortController().signal, maxTokens: 500, search: true, reserve, settle,
    })
    expect(result).toEqual({ output: { result: "ok", entries: [] },
      citations: [{ url: "https://fuente.cl/", title: "Fuente", content: "Cita" }] })
    expect(reserve).toHaveBeenCalledTimes(2)
    expect(settle).toHaveBeenNthCalledWith(1, "reservation", expect.objectContaining({ generationId: "gen-1", costUsd: 0.009 }), "invalid")
    expect(settle).toHaveBeenNthCalledWith(2, "reservation", expect.objectContaining({
      generationId: "gen-2", inputTokens: 100, outputTokens: 50, costUsd: 0.009, searches: 1, cachedTokens: 10, reasoningTokens: 20,
      costDetails: { upstream_inference_cost: 0.002 },
    }), "ok")
    const [, first, second] = (mockedFetch.mock.calls as unknown as [string, RequestInit][])
      .map(([, init]) => JSON.parse(String(init.body ?? "{}")))
    expect(first).toMatchObject({ max_tool_calls: 1, provider: { require_parameters: true },
      tools: [{ type: "openrouter:web_search", parameters: { max_uses: 1, max_results: 5, max_total_results: 5 } }] })
    expect(second.messages[1].content).toContain("result (invalid_type)")
  })

  it("retries syntactically invalid JSON with a corrective prompt", async () => {
    const { client, mockedFetch, config } = localClient([catalog(), complete("gen-1", '{"broken":'),
      complete("gen-2", '{"result":"ok","entries":[]}')])
    const settle = vi.fn(async () => {})
    await client.complete({
      name: "compose", schema: optionsSchema, models: [config.XRAY_MODEL_FAST], system: "", prompt: "",
      signal: new AbortController().signal, maxTokens: 100, reserve: async () => "hold", settle,
    })
    const [, init] = (mockedFetch.mock.calls as unknown as [string, RequestInit][])[2]
    expect(JSON.parse(String(init.body)).messages[1].content).toContain("not valid JSON")
    expect(settle).toHaveBeenNthCalledWith(1, "hold", expect.objectContaining({ generationId: "gen-1" }), "invalid")
  })

  it("honors Retry-After and keeps server tools out of stages that do not search", async () => {
    const { client, mockedFetch, config } = localClient([catalog(), new Response("", { status: 429, headers: { "Retry-After": "0" } }),
      complete("gen-1", '{"result":"ok","entries":[]}')])
    const settle = vi.fn(async () => {})
    await client.complete({
      name: "business", schema: optionsSchema, models: [config.XRAY_MODEL_FAST], system: "", prompt: "",
      signal: new AbortController().signal, maxTokens: 100, reserve: async () => "hold", settle,
    })
    const [, init] = (mockedFetch.mock.calls as unknown as [string, RequestInit][])[1]
    expect(JSON.parse(String(init.body))).not.toHaveProperty("tools")
    expect(settle).toHaveBeenNthCalledWith(1, "hold", expect.anything(), "rejected")
  })
})
