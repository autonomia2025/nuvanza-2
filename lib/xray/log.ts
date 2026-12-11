import type { XrayConfig } from "./config"

export function createRedactor(config: XrayConfig) {
  const secrets = [
    config.OPENROUTER_API_KEY, config.SUPABASE_SECRET_KEY, config.XRAY_INTERNAL_TOKEN,
    config.XRAY_IP_HASH_SALT, config.TURNSTILE_SECRET_KEY, config.XRAY_LEAD_WEBHOOK_URL, config.RESEND_API_KEY,
  ].filter((value): value is string => Boolean(value))
  return (value: string) => {
    for (const secret of secrets) {
      value = value.replaceAll(secret, "[redacted]").replaceAll(encodeURIComponent(secret), "[redacted]")
    }
    return value.replace(/\bBearer\s+[\w.+/=-]+|\b(?:sk-or-v1-|sb_secret_)[\w-]+/gi, "[redacted]")
  }
}

export function makeLogger(config: XrayConfig) {
  const redact = createRedactor(config)
  return (event: string, error: unknown) => {
    console.error("[xray]", event, redact(error instanceof Error ? error.message : "Unexpected error").slice(0, 500))
  }
}
