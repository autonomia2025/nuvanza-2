import { describe, expect, it } from "vitest"
import { AnswersInput, checkEmail, createSlug, EventInput, hashIp, LeadSchema, SlugSchema, StartInput, validBearer } from "./api-input"
import { prepareTarget } from "./pipeline"

describe("X-Ray request inputs", () => {
  it("validates start payloads and rejects unsupported target URLs", () => {
    expect(StartInput.safeParse({ url: "empresa.cl", force: true }).success).toBe(true)
    expect(StartInput.safeParse({ url: "empresa.cl", force: "true" }).success).toBe(false)
    expect(StartInput.safeParse({ url: "a".repeat(2_049) }).success).toBe(false)
    expect(StartInput.safeParse({ url: "empresa.cl", unexpected: true }).success).toBe(false)
    expect(() => prepareTarget("http://127.0.0.1")).toThrow()
    expect(prepareTarget("empresa.cl?session=example").url).toBe("https://empresa.cl/")
  })

  it("sanitizes and limits answers, checks lead consent and whitelists events", () => {
    expect(AnswersInput.parse({ answers: [{ questionId: "q1", text: " Hola <b>equipo\n de obra " }] }).answers[0].text).toBe("Hola b equipo de obra")
    expect(AnswersInput.safeParse({ answers: Array(2).fill({ questionId: "q1", text: "ejemplo" }) }).success).toBe(false)
    expect(LeadSchema.safeParse({ email: "equipo@empresa.cl", consent: false }).success).toBe(false)
    const slug = createSlug()
    expect(EventInput.safeParse({ slug, type: "booking_clicked" }).success).toBe(true)
    expect(EventInput.safeParse({ slug, type: "booking_arbitrary" }).success).toBe(false)
  })

  it("generates canonical base64url slugs with 128 bits of input entropy", () => {
    const slugs = Array.from({ length: 1_000 }, createSlug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(slugs.every((slug) => SlugSchema.safeParse(slug).success && Buffer.from(slug, "base64url").length === 16)).toBe(true)
    expect(SlugSchema.safeParse(slugs[0].slice(0, 21) + "Z").success).toBe(false)
  })

  it("flags free providers, rejects obvious disposable domains and accepts work addresses", () => {
    expect(checkEmail("persona@gmail.com")).toEqual({ allowed: true, freeProvider: true })
    expect(checkEmail("persona@sub.mailinator.com").allowed).toBe(false)
    expect(checkEmail("persona@empresa.cl")).toEqual({ allowed: true, freeProvider: false })
    expect(checkEmail("persona@")).toEqual({ allowed: false, freeProvider: false })
  })

  it("validates internal authorization and hashes client IPs with a salt", () => {
    expect(validBearer("Bearer ejemplo-interno", "ejemplo-interno")).toBe(true)
    expect(validBearer("Bearer ejemplo-intern", "ejemplo-interno")).toBe(false)
    expect(validBearer(null, undefined)).toBe(false)
    expect(hashIp("192.0.2.1", "example-a")).toMatch(/^[\da-f]{64}$/)
    expect(hashIp("192.0.2.1", "example-a")).not.toBe(hashIp("192.0.2.1", "example-b"))
  })
})
