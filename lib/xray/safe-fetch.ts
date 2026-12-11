import { Resolver } from "node:dns/promises"
import { isIP } from "node:net"
import { Agent, ProxyAgent, fetch as undiciFetch, type Dispatcher } from "undici"
import type { SiteHeaders } from "./schemas"
import { assertPublicAddress, normalizeTarget, resolveTargetReference } from "./url-safety"

export { extractPage } from "./extract-page"

const USER_AGENT = "NuvanzaXRay/1.0 (+https://nuvanza.cl/xray)"
const TIMEOUT_MS = 8_000
const MAX_BODY_BYTES = 1_500_000
const MAX_REDIRECTS = 3
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])
const EXPOSED_HEADERS = ["content-type", "server", "x-powered-by", "x-generator", "cf-ray", "x-vercel-id", "x-nf-request-id", "x-amz-cf-id", "via"] as const

type RobotsPolicy = { rules: RobotsRule[] } | { unavailable: "client" | "server" }
export type RobotsCache = Map<string, Promise<RobotsPolicy>>

export interface SafeFetchOptions {
  signal?: AbortSignal
  /** Pass the same cache to each page fetch in a crawl to enforce robots rules on every hop. */
  robotsCache?: RobotsCache
}

export interface SafeFetchResult {
  finalUrl: string
  status: number
  headers: SiteHeaders
  html: string
}

export async function resolvePublicAddress(hostname: string, signal: AbortSignal) {
  signal.throwIfAborted()
  const resolver = new Resolver()
  const cancel = () => resolver.cancel()
  signal.addEventListener("abort", cancel, { once: true })
  const ignoreMissingRecord = (error: NodeJS.ErrnoException): string[] => {
    if (error.code === "ENODATA" || error.code === "ENOTFOUND") return []
    throw error
  }

  try {
    const [ipv4, ipv6] = await Promise.all([
      resolver.resolve4(hostname).catch(ignoreMissingRecord),
      resolver.resolve6(hostname).catch(ignoreMissingRecord),
    ])
    signal.throwIfAborted()
    const addresses = [...ipv4, ...ipv6]
    if (!addresses.length) throw new Error("No A or AAAA records found.")
    addresses.forEach(assertPublicAddress)
    return { address: addresses[0], family: isIP(addresses[0]) }
  } finally {
    signal.removeEventListener("abort", cancel)
    resolver.cancel()
  }
}

async function readBody(response: Awaited<ReturnType<typeof undiciFetch>>): Promise<string> {
  if (Number(response.headers.get("content-length")) > MAX_BODY_BYTES) {
    throw new Error("Response exceeds the page size limit.")
  }
  if (!response.body) return ""

  const charset = response.headers.get("content-type")?.match(/;\s*charset\s*=\s*"?([\w-]+)/i)?.[1]
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder(charset)
  } catch {
    decoder = new TextDecoder()
  }

  let size = 0
  const chunks: string[] = []
  const reader = response.body.getReader()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BODY_BYTES) throw new Error("Response exceeds the page size limit.")
      chunks.push(decoder.decode(value, { stream: true }))
    }
    chunks.push(decoder.decode())
    return chunks.join("")
  } finally {
    reader.releaseLock()
  }
}

/**
 * Development-only escape hatch for sandboxes whose only egress is an HTTPS proxy without local DNS.
 * The proxy resolves DNS, so the pinned-IP check is skipped; URL and host checks still apply.
 * It can never be enabled on Vercel or in a production build.
 */
export function devProxyEnabled(): boolean {
  const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy
  if (process.env.XRAY_DEV_FETCH_VIA_PROXY !== "1" || !proxy) return false
  return !process.env.VERCEL && process.env.NODE_ENV !== "production"
}

function devProxyDispatcher(): Dispatcher | null {
  return devProxyEnabled() ? new ProxyAgent((process.env.HTTPS_PROXY ?? process.env.https_proxy)!) : null
}

async function fetchPage(input: string, opts: SafeFetchOptions, forRobots: boolean): Promise<SafeFetchResult> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout
  let target = normalizeTarget(input)

  for (let hop = 0; ; hop++) {
    if (opts.robotsCache && !(await robotsAllowed(target.url, opts.robotsCache, signal))) {
      throw new Error("Access to this path is disallowed by robots.txt.")
    }
    const devDispatcher = devProxyDispatcher()
    const pinned = devDispatcher ? null : await resolvePublicAddress(target.hostname, signal)
    const hostname = target.hostname
    // Keep the URL hostname for HTTP Host and TLS verification. Only socket DNS is overridden.
    const agent: Dispatcher = devDispatcher ?? new Agent({
      connect: {
        lookup(requestedHost, options, callback) {
          if (requestedHost !== hostname) {
            callback(new Error("Unexpected hostname during connection."), "", 0)
          } else if (!pinned) {
            callback(new Error("Missing pinned address."), "", 0)
          } else if (options.all) {
            callback(null, [pinned])
          } else {
            callback(null, pinned.address, pinned.family)
          }
        },
      },
    })

    try {
      const response = await undiciFetch(target.url, {
        dispatcher: agent,
        redirect: "manual",
        credentials: "omit",
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: forRobots ? "text/plain, text/html;q=0.5" : "text/html",
        },
      })
      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get("location")
        if (!location) throw new Error("Redirect has no Location header.")
        if (hop >= MAX_REDIRECTS) throw new Error("Too many redirects.")
        target = resolveTargetReference(location, target.url)
        continue
      }

      const headers: SiteHeaders = {}
      for (const name of EXPOSED_HEADERS) {
        const value = response.headers.get(name)
        if (value !== null) headers[name] = value.slice(0, 2_048)
      }
      const result = { finalUrl: target.url, status: response.status, headers }
      // Only the status of a robots error matters. Some sites return an image or binary error page.
      if (forRobots && (response.status >= 400 || response.status === 204 || response.status === 205)) {
        return { ...result, html: "" }
      }

      const mime = headers["content-type"]?.split(";", 1)[0].trim().toLowerCase()
      if (mime !== "text/html" && !(forRobots && mime === "text/plain")) {
        throw new Error("Unsupported response content type.")
      }
      return { ...result, html: await readBody(response) }
    } finally {
      // Closing the dedicated dispatcher also cancels an unread redirect or oversized body.
      await agent.destroy()
    }
  }
}

export function safeFetch(input: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  return fetchPage(input, opts, false)
}

export interface RobotsRule {
  allow: boolean
  pattern: string
  specificity: number
}

function normalizeRobotsPath(path: string): string {
  return path.replace(/%[\da-f]{2}|[^\x00-\x7f]/giu, (part) => {
    if (part.startsWith("%")) {
      const decoded = String.fromCharCode(Number.parseInt(part.slice(1), 16))
      return /^[a-z\d._~-]$/i.test(decoded) ? decoded : part.toUpperCase()
    }
    return encodeURIComponent(part)
  })
}

export function parseRobots(text: string): RobotsRule[] {
  const specific: RobotsRule[] = []
  const wildcard: RobotsRule[] = []
  let foundSpecific = false
  let groupSpecific = false
  let groupWildcard = false
  let readingRules = false

  for (const line of text.replace(/^\uFEFF/u, "").split(/\r\n?|\n/u)) {
    const directive = line.split("#", 1)[0]
    const colon = directive.indexOf(":")
    if (colon < 0) continue
    const field = directive.slice(0, colon).trim().toLowerCase()
    const value = directive.slice(colon + 1).trim()
    if (field === "user-agent") {
      if (readingRules) {
        groupSpecific = false
        groupWildcard = false
      }
      readingRules = false
      const agent = value.toLowerCase()
      if (agent === "nuvanzaxray") groupSpecific = foundSpecific = true
      if (agent === "*") groupWildcard = true
      continue
    }
    if (field !== "allow" && field !== "disallow") continue
    readingRules = true
    if ((!groupSpecific && !groupWildcard) || !value || !/^[/*]/u.test(value)) continue

    const pattern = normalizeRobotsPath(value)
    const specificity = pattern.replace(/\*|\$$/g, "").replace(/%[\dA-F]{2}/g, "x").length
    const rule = { allow: field === "allow", pattern, specificity }
    if (groupSpecific) specific.push(rule)
    else wildcard.push(rule)
  }
  return foundSpecific ? specific : wildcard
}

function matchesRule(path: string, pattern: string): boolean {
  const anchored = pattern.endsWith("$")
  if (anchored) pattern = pattern.slice(0, -1)
  const [prefix, ...parts] = pattern.split("*")
  if (!parts.length) return anchored ? path === prefix : path.startsWith(prefix)
  if (!path.startsWith(prefix)) return false

  let offset = prefix.length
  let end = path.length
  if (anchored) {
    const suffix = parts.pop() ?? ""
    if (!path.endsWith(suffix)) return false
    end -= suffix.length
  }
  for (const part of parts) {
    const index = path.indexOf(part, offset)
    if (index < 0 || index + part.length > end) return false
    offset = index + part.length
  }
  return offset <= end
}

export function isRobotsPathAllowed(rules: readonly RobotsRule[], path: string): boolean {
  const normalized = normalizeRobotsPath(path)
  let best: RobotsRule | undefined
  for (const rule of rules) {
    if (best && (rule.specificity < best.specificity || (rule.specificity === best.specificity && best.allow))) {
      continue
    }
    if (matchesRule(normalized, rule.pattern)) best = rule
  }
  return best?.allow ?? true
}

async function loadRobots(origin: string): Promise<RobotsPolicy> {
  try {
    const { status, html } = await fetchPage(`${origin}/robots.txt`, {}, true)
    if (status >= 400 && status < 500) return { unavailable: "client" }
    if (status >= 200 && status < 300) return { rules: parseRobots(html) }
  } catch {
    // Treat a failed or timed-out request like an unreachable robots file.
  }
  return { unavailable: "server" }
}

async function waitForPolicy(policy: Promise<RobotsPolicy>, signal?: AbortSignal): Promise<RobotsPolicy> {
  if (!signal) return policy
  signal.throwIfAborted()
  let abort: () => void = () => undefined
  const stopped = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason)
    signal.addEventListener("abort", abort, { once: true })
  })
  try {
    return await Promise.race([policy, stopped])
  } finally {
    signal.removeEventListener("abort", abort)
  }
}

/** Supply a fresh cache per run and share it across that run's page requests. */
export async function robotsAllowed(input: string, cache: RobotsCache = new Map(), signal?: AbortSignal): Promise<boolean> {
  signal?.throwIfAborted()
  const { url } = normalizeTarget(input)
  const { origin, pathname, search } = new URL(url)
  let policy = cache.get(origin)
  if (!policy) {
    policy = loadRobots(origin)
    cache.set(origin, policy)
  }

  const result = await waitForPolicy(policy, signal)
  if ("rules" in result) return isRobotsPathAllowed(result.rules, pathname + search)
  return result.unavailable === "client" || (pathname === "/" && !search)
}
