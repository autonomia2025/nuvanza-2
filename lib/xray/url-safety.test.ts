import { describe, expect, it } from "vitest"
import { assertPublicAddress, normalizeTarget } from "./url-safety"

describe("normalizeTarget", () => {
  it("canonicalizes the host, IDNs, and ports while ignoring fragments", () => {
    expect(normalizeTarget("  empresa.cl  ")).toEqual({
      url: "https://empresa.cl/", hostname: "empresa.cl", registrableDomain: "empresa.cl",
    })
    expect(normalizeTarget("https://WWW.EMPRESA.CL.:443/x?q=1#section")).toEqual({
      url: "https://www.empresa.cl/x?q=1", hostname: "www.empresa.cl", registrableDomain: "empresa.cl",
    })
    expect(normalizeTarget("https://mañana.es").hostname).toBe("xn--maana-pta.es")
    expect(normalizeTarget("empresa.cl:80").url).toBe("https://empresa.cl:80/")
    expect(normalizeTarget("http://empresa.cl:80").url).toBe("http://empresa.cl/")
  })

  it.each([
    ["https://www.example.com.ar", "example.com.ar"],
    ["shop.example.co.uk", "example.co.uk"],
    ["services.example.com.au", "example.com.au"],
    ["a.team.github.io", "team.github.io"],
  ])("finds the registrable domain of %s", (input, domain) => {
    expect(normalizeTarget(input).registrableDomain).toBe(domain)
  })

  it.each([
    "127.0.0.1", "0x7f000001", "0177.0.0.1", "2130706433", "127.1", "[::1]",
    "[::ffff:127.0.0.1]", "8.8.8.8", "169.254.169.254", "metadata.google.internal",
    "10.0.0.1", "192.168.1.1", "100.64.0.1", "user:pass@empresa.cl", "https://@empresa.cl",
    "https://empresa.cl@169.254.169.254", "file:///etc/passwd", "javascript:alert(1)", "ftp://empresa.cl",
    "https://empresa.cl:22", "empresa.cl:22", "localhost.", "a.local", "a.lan", "router.home.arpa",
    "employee", "example.invalid", "example.unallocatedtld", "company.123", "foo..com", "bad_.com",
    "-bad.com", "co.uk", "https:///empresa.cl", "https://empresa.cl\\@example.com",
  ])("rejects %s", (input) => {
    expect(() => normalizeTarget(input)).toThrow()
  })
})

describe("assertPublicAddress", () => {
  it.each([
    "0.0.0.0", "0.1.0.1", "10.0.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1",
    "192.168.1.1", "100.64.0.1", "100.127.255.255", "224.0.0.1", "240.0.0.1", "255.255.255.255",
    "192.0.2.1", "198.18.0.1", "203.0.113.1", "0x7f000001", "::", "::1", "::ffff:127.0.0.1",
    "::ffff:192.168.1.1", "64:ff9b::a9fe:a9fe", "64:ff9b::a00:1", "64:ff9b:1::808:808",
    "fc00::1", "fd00::1", "fe80::1", "fe80::1%eth0", "ff02::1", "2001:db8::1", "2002:7f00:1::",
    "3fff::1", "4000::1",
  ])("blocks %s", (address) => {
    expect(() => assertPublicAddress(address)).toThrow()
  })

  it.each(["1.1.1.1", "8.8.8.8", "100.128.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8", "64:ff9b::808:808"])(
    "allows %s", (address) => {
      expect(() => assertPublicAddress(address)).not.toThrow()
    },
  )
})
