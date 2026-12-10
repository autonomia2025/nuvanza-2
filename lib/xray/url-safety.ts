import { isIP } from "node:net"
import ipaddr from "ipaddr.js"
import { publicTlds } from "./public-tlds"
import type { NormalizedTarget } from "./schemas"

const disallowedSuffixes = ["localhost", "local", "internal", "lan", "home.arpa", "onion", "arpa"]
const labelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

// Common public registration boundaries in the crawl's markets, plus shared hosting domains.
const multiLabelSuffixes = new Set([
  "co.cl", "gob.cl", "gov.cl", "mil.cl",
  "bet.ar", "com.ar", "coop.ar", "edu.ar", "gob.ar", "gov.ar", "int.ar", "mil.ar",
  "musica.ar", "mutual.ar", "net.ar", "org.ar", "seg.ar", "senasa.ar", "tur.ar",
  "ac.uk", "co.uk", "gov.uk", "ltd.uk", "me.uk", "net.uk", "nhs.uk", "org.uk", "plc.uk", "police.uk",
  "asn.au", "com.au", "edu.au", "gov.au", "id.au", "net.au", "org.au",
  "com.br", "edu.br", "gov.br", "net.br", "org.br",
  "com.co", "edu.co", "gov.co", "net.co", "nom.co", "org.co",
  "com.mx", "edu.mx", "gob.mx", "net.mx", "org.mx",
  "com.pe", "edu.pe", "gob.pe", "net.pe", "org.pe",
  "co.jp", "ne.jp", "or.jp", "ac.jp", "go.jp", "co.nz", "net.nz", "org.nz", "ac.nz", "govt.nz",
  "co.in", "firm.in", "net.in", "org.in", "gen.in", "ind.in", "co.za", "org.za", "net.za",
  "com.cn", "net.cn", "org.cn", "gov.cn", "com.sg", "net.sg", "org.sg", "com.hk",
  "github.io", "gitlab.io", "pages.dev", "workers.dev", "vercel.app", "netlify.app",
  "web.app", "firebaseapp.com", "blogspot.com", "wordpress.com", "herokuapp.com", "appspot.com",
  "wixsite.com", "azurewebsites.net", "cloudfront.net",
])

export function normalizeTarget(input: string): NormalizedTarget {
  const value = input.trim()
  if (!value || value.length > 8_192 || /[\\\s\u0000-\u001f\u007f]/u.test(value)) {
    throw new Error("Enter a valid website URL.")
  }

  const withScheme = /^https?:\/\//i.test(value)
  const explicitScheme = /^[a-z][a-z\d+.-]*:/i.test(value)
  const bareHostWithPort = /^[^/?#:@]+\.[^/?#:@]+:\d+(?:[/?#]|$)/.test(value)
  if (explicitScheme && !withScheme && !bareHostWithPort) {
    throw new Error("Only HTTP and HTTPS website URLs are allowed.")
  }

  const absolute = withScheme ? value : `https://${value}`
  const authority = absolute.match(/^https?:\/\/([^/?#]+)/i)?.[1]
  if (!authority || authority.includes("@")) {
    throw new Error("The website URL needs a host and cannot contain credentials.")
  }

  const url = new URL(absolute)
  if (url.username || url.password || (url.port && url.port !== "80" && url.port !== "443")) {
    throw new Error("Credentials and nonstandard ports are not allowed.")
  }

  // WHATWG URL converts IDNs to ASCII and canonicalizes alternate IPv4 notations.
  const hostname = url.hostname.replace(/\.$/, "").toLowerCase()
  const labels = hostname.split(".")
  const tld = labels.at(-1) ?? ""
  if (
    hostname.length > 253 || labels.length < 2 || !labels.every((label) => labelPattern.test(label))
    || ipaddr.isValid(hostname) || !publicTlds.has(tld)
    || disallowedSuffixes.some((suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`))
  ) {
    throw new Error("Use a public DNS hostname with a valid top-level domain.")
  }

  const suffixLength = multiLabelSuffixes.has(labels.slice(-2).join(".")) ? 2 : 1
  if (labels.length <= suffixLength) throw new Error("Use a registrable website domain.")

  url.hostname = hostname
  url.hash = ""
  return { url: url.href, hostname, registrableDomain: labels.slice(-(suffixLength + 1)).join(".") }
}

export function resolveTargetReference(reference: string, base: string): NormalizedTarget {
  const value = reference.trim()
  if (/[\\\u0000-\u001f\u007f]/u.test(value)) throw new Error("Invalid website reference.")

  // Validate authorities before URL resolution can discard empty credentials.
  if (/^https?:\/\//i.test(value)) return normalizeTarget(value)
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) throw new Error("Only HTTP and HTTPS website URLs are allowed.")
  if (value.startsWith("//")) return normalizeTarget(`${new URL(base).protocol}${value}`)
  return normalizeTarget(new URL(value, base).href)
}

const globalUnicast = ipaddr.IPv6.parse("2000::")
const nat64 = ipaddr.IPv6.parse("64:ff9b::")
const specialIPv6 = [
  [ipaddr.IPv6.parse("2001::"), 23],
  [ipaddr.IPv6.parse("2002::"), 16],
  [ipaddr.IPv6.parse("3fff::"), 20],
] as const

export function assertPublicAddress(ip: string): void {
  const blocked = () => new Error("The website resolves to a non-public IP address.")
  if (!isIP(ip) || ip.includes("%")) throw blocked()

  const address = ipaddr.parse(ip)
  if (address instanceof ipaddr.IPv4) {
    if (address.range() !== "unicast") throw blocked()
    return
  }
  if (address.isIPv4MappedAddress()) {
    assertPublicAddress(address.toIPv4Address().toString())
    return
  }
  if (address.match(nat64, 96)) {
    assertPublicAddress(address.toByteArray().slice(-4).join("."))
    return
  }

  // Exclude non-global allocations plus additional special-use global-unicast blocks.
  if (address.range() !== "unicast" || !address.match(globalUnicast, 3)
    || specialIPv6.some(([network, prefix]) => address.match(network, prefix))) {
    throw blocked()
  }
}
