import { describe, expect, it, vi } from "vitest"
import { emailConfigured, oneLine, sendEmail } from "./email"

describe("sendEmail", () => {
  const settings = { RESEND_API_KEY: "test-key", EMAIL_FROM: "Nuvanza <hola@nuvanza.cl>" }

  it("posts a plain-text email to Resend with a single-line subject", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }))
    await sendEmail(settings, { to: "hola@nuvanza.cl", subject: "Hola\r\nBcc: x@y.z", text: "Cuerpo", replyTo: "ana@empresa.cl" },
      fetchImpl as unknown as typeof fetch)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.resend.com/emails")
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-key" })
    expect(JSON.parse(String(init.body))).toEqual({ from: settings.EMAIL_FROM, to: ["hola@nuvanza.cl"],
      subject: "Hola Bcc: x@y.z", text: "Cuerpo", reply_to: "ana@empresa.cl" })
  })

  it("fails loudly when the provider rejects or nothing is configured", async () => {
    const rejected = vi.fn(async () => new Response("{}", { status: 422 }))
    await expect(sendEmail(settings, { to: "a@b.cl", subject: "s", text: "t" }, rejected as unknown as typeof fetch))
      .rejects.toThrow("HTTP 422")
    await expect(sendEmail({}, { to: "a@b.cl", subject: "s", text: "t" })).rejects.toThrow("not configured")
    expect(emailConfigured({})).toBe(false)
    expect(oneLine("  a\n\tb  ")).toBe("a b")
  })
})
