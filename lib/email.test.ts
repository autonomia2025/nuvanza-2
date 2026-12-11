import { expect, it, vi } from "vitest"
import { emailConfigured, oneLine, sendEmail } from "./email"

const settings = { RESEND_API_KEY: "test-key", EMAIL_FROM: "Nuvanza <hola@nuvanza.cl>" }

it("sends text, HTML, reply-to and base64 attachments through Resend", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 200 }))
  const attachments = [{ filename: "30-dias-empresa.pdf", content: Buffer.from("%PDF-1.3").toString("base64") }]
  await sendEmail(settings, {
    to: "ana@empresa.cl", subject: "Informe\r\n Empresa", text: "Tu plan", html: "<p>Tu plan</p>",
    replyTo: "hola@nuvanza.cl", attachments,
  }, fetcher)
  const [url, options] = fetcher.mock.calls[0]
  expect(url).toBe("https://api.resend.com/emails")
  expect(options).toMatchObject({ method: "POST", headers: { Authorization: "Bearer test-key" } })
  expect(JSON.parse(String(options?.body))).toEqual({
    from: settings.EMAIL_FROM, to: ["ana@empresa.cl"], subject: "Informe Empresa", text: "Tu plan",
    html: "<p>Tu plan</p>", reply_to: "hola@nuvanza.cl", attachments,
  })
})

it("preserves text-only delivery and reports a provider error without its response body", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response("private data", { status: 400 }))
  await expect(sendEmail(settings, { to: "ana@empresa.cl", subject: "Hola\r\nBcc: x@y.z", text: "Tu plan", replyTo: "hola@nuvanza.cl" }, fetcher))
    .rejects.toThrow(/^Email provider HTTP 400\.$/u)
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    from: settings.EMAIL_FROM, to: ["ana@empresa.cl"], subject: "Hola Bcc: x@y.z", text: "Tu plan", reply_to: "hola@nuvanza.cl",
  })
  await expect(sendEmail({}, { to: "a@b.cl", subject: "s", text: "t" })).rejects.toThrow("not configured")
  expect(emailConfigured({})).toBe(false)
  expect(oneLine("  a\n\tb  ")).toBe("a b")
})
