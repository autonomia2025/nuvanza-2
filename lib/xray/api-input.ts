import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { isIP } from "node:net"
import { z } from "zod"

export const SlugSchema = z.string().regex(/^[A-Za-z0-9_-]{21}[AQgw]$/)
export const createSlug = () => randomBytes(16).toString("base64url")

export const StartInput = z.strictObject({
  url: z.string().trim().min(1).max(2_048),
  force: z.boolean().optional(),
  turnstileToken: z.string().min(1).max(2_048).optional(),
})

function plainText(max: number) {
  return z.string().max(max * 2).transform((value) => value
    .replace(/[<>\u0000-\u001f\u007f]/gu, " ").replace(/\s+/gu, " ").trim())
    .pipe(z.string().min(1).max(max))
}

function messageText(max: number) {
  return z.string().max(max * 2).transform((value) => value.replace(/\r\n?/gu, "\n")
    .replace(/[<>\u0000-\u0009\u000b-\u001f\u007f]/gu, " ").replace(/[ \t]+/gu, " ").replace(/\n{3,}/gu, "\n\n").trim())
    .pipe(z.string().min(1).max(max))
}

// Landing contact form. Field names match public/index.html; `sitio` is a honeypot humans never see.
export const ContactInput = z.object({
  nombre: plainText(80),
  empresa: plainText(120),
  correo: z.email().max(120).transform((email) => email.toLowerCase()),
  mensaje: messageText(2000),
  sitio: z.string().max(200).optional(),
  verificacion: z.string().max(2_048).optional(),
})

export const AnswersInput = z.strictObject({
  answers: z.array(z.strictObject({ questionId: z.string().trim().min(1).max(80), text: plainText(600) }))
    .max(3).refine((answers) => new Set(answers.map(({ questionId }) => questionId)).size === answers.length),
})

export const LeadSchema = z.strictObject({
  email: z.email().max(254).transform((email) => email.toLowerCase()),
  name: plainText(100).optional(),
  company: plainText(120).optional(),
  role: plainText(100).optional(),
  consent: z.literal(true),
  intent: z.enum(["contact", "capacity", "report_email"]).optional(),
  marketingConsent: z.boolean().optional(),
  turnstileToken: StartInput.shape.turnstileToken,
})

export const CapacityLeadSchema = LeadSchema.omit({ intent: true, marketingConsent: true, turnstileToken: true }).extend({ url: StartInput.shape.url })

export const EventInput = z.strictObject({
  slug: SlugSchema,
  type: z.enum(["contact_requested", "booking_clicked", "report_opened", "demo_opened", "shared"]),
})

const disposable = new Set([
  "10minutemail.com", "burnermail.io", "dispostable.com", "emailondeck.com", "getnada.com",
  "guerrillamail.com", "guerrillamail.net", "guerrillamail.org", "guerrillamailblock.com",
  "maildrop.cc", "mailinator.com", "mailinator.net", "mail.tm", "moakt.com", "sharklasers.com",
  "temp-mail.org", "tempmail.com", "throwawaymail.com", "trashmail.com", "yopmail.com", "yopmail.net",
])
const free = new Set([
  "aol.com", "gmail.com", "googlemail.com", "gmx.com", "hotmail.com", "hotmail.cl", "icloud.com", "live.com",
  "me.com", "msn.com", "outlook.com", "outlook.cl", "proton.me", "protonmail.com", "pm.me", "tuta.com",
  "tutanota.com", "yahoo.com", "yahoo.cl", "yahoo.es", "ymail.com", "zoho.com",
])

export function checkEmail(email: string) {
  const valid = z.email().max(254).safeParse(email)
  if (!valid.success) return { allowed: false, freeProvider: false }
  const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase()
  const domains = domain.split(".").map((_, index, labels) => labels.slice(index).join("."))
  return { allowed: !domains.some((part) => disposable.has(part)), freeProvider: free.has(domain) }
}

export function validBearer(auth: string | null, expected: string | undefined) {
  if (!auth || !expected || auth.length > 4_096) return false
  const token = /^Bearer ([^\s]+)$/i.exec(auth)?.[1]
  if (!token) return false
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(token), digest(expected))
}

const developmentSalt = randomBytes(32)

export function requestIp(request: Request) {
  const header = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")
    : request.headers.get("x-forwarded-for")
  const candidate = header?.split(",")[0].trim()
  return candidate && isIP(candidate) ? candidate : undefined
}

export function hashIp(ip: string | undefined, salt: string | undefined) {
  return createHmac("sha256", salt ?? developmentSalt).update(ip ?? "unknown").digest("hex")
}
