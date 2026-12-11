// Transactional email through Resend's HTTP API. Server-only: never import from client code.
export type EmailMessage = {
  to: string
  subject: string
  text: string
  html?: string
  replyTo?: string
  attachments?: { filename: string; content: string }[]
}
export type EmailSettings = { RESEND_API_KEY?: string; EMAIL_FROM?: string; NOTIFY_EMAIL_TO?: string }

export function emailConfigured(settings: EmailSettings) {
  return Boolean(settings.RESEND_API_KEY && settings.EMAIL_FROM)
}

export function oneLine(value: string, max = 120) {
  return value.replace(/[\r\n\t]+/gu, " ").replace(/\s+/gu, " ").trim().slice(0, max)
}

export async function sendEmail(settings: EmailSettings, message: EmailMessage, fetchImpl: typeof fetch = fetch) {
  if (!settings.RESEND_API_KEY || !settings.EMAIL_FROM) throw new Error("Email delivery is not configured.")
  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8_000),
    headers: { Authorization: `Bearer ${settings.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: settings.EMAIL_FROM, to: [message.to], subject: oneLine(message.subject, 160), text: message.text,
      ...(message.html !== undefined ? { html: message.html } : {}),
      ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      ...(message.attachments?.length ? { attachments: message.attachments } : {}),
    }),
  })
  await response.body?.cancel()
  if (!response.ok) throw new Error(`Email provider HTTP ${response.status}.`)
}
