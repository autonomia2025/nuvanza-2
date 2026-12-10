import type { LookupFunction } from "node:net"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { extractPage, isRobotsPathAllowed, parseRobots, robotsAllowed, safeFetch, type RobotsCache } from "./safe-fetch"
import { SitePageSchema } from "./schemas"

const mocks = vi.hoisted(() => ({
  resolve4: vi.fn<(hostname: string) => Promise<string[]>>(),
  resolve6: vi.fn<(hostname: string) => Promise<string[]>>(),
  cancel: vi.fn(),
  fetch: vi.fn<(url: string, options: unknown) => Promise<Response>>(),
  connect: vi.fn<(lookup: LookupFunction) => void>(),
  destroy: vi.fn(),
}))

vi.mock("node:dns/promises", () => ({
  Resolver: class {
    resolve4 = mocks.resolve4
    resolve6 = mocks.resolve6
    cancel = mocks.cancel
  },
}))

vi.mock("undici", () => ({
  fetch: mocks.fetch,
  Agent: class {
    constructor({ connect }: { connect: { lookup: LookupFunction } }) {
      mocks.connect(connect.lookup)
    }
    destroy = mocks.destroy
  },
}))

const htmlResponse = (text: string) => new Response(text, { headers: { "content-type": "text/html; charset=utf-8" } })
const plainResponse = (text: string) => new Response(text, { headers: { "content-type": "text/plain" } })

beforeEach(() => {
  vi.resetAllMocks()
  mocks.resolve4.mockResolvedValue(["93.184.215.14"])
  mocks.resolve6.mockResolvedValue([])
})

describe("safeFetch", () => {
  it("connects only to the pinned address and sends the expected hostname and headers", async () => {
    mocks.fetch.mockResolvedValue(new Response("<h1>Inicio</h1>", {
      headers: { "content-type": "text/html", server: "Example", "set-cookie": "demo=yes", "x-private": "example" },
    }))

    expect(await safeFetch("Empresa.cl/")).toEqual({
      finalUrl: "https://empresa.cl/", status: 200, html: "<h1>Inicio</h1>",
      headers: { "content-type": "text/html", server: "Example" },
    })
    expect(mocks.resolve4).toHaveBeenCalledExactlyOnceWith("empresa.cl")
    expect(mocks.resolve6).toHaveBeenCalledExactlyOnceWith("empresa.cl")
    expect(mocks.fetch).toHaveBeenCalledWith("https://empresa.cl/", expect.objectContaining({
      redirect: "manual",
      credentials: "omit",
      headers: { "user-agent": "NuvanzaXRay/1.0 (+https://nuvanza.cl/xray)", accept: "text/html" },
    }))
    const [[lookup]] = mocks.connect.mock.calls
    const callback = vi.fn()
    lookup("empresa.cl", { all: true }, callback)
    expect(callback).toHaveBeenCalledWith(null, [{ address: "93.184.215.14", family: 4 }])
    lookup("empresa.cl", {}, callback)
    expect(callback).toHaveBeenCalledWith(null, "93.184.215.14", 4)
    lookup("otra.cl", {}, callback)
    expect(callback).toHaveBeenCalledWith(expect.any(Error), "", 0)
    expect(mocks.destroy).toHaveBeenCalledTimes(1)
  })

  it("rejects a mixed public A and private AAAA answer before connecting", async () => {
    mocks.resolve6.mockResolvedValue(["fd00::1"])
    await expect(safeFetch("empresa.cl")).rejects.toThrow("non-public IP")
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("permits a public AAAA when only that record type exists", async () => {
    mocks.resolve4.mockRejectedValue(Object.assign(new Error("No A record"), { code: "ENODATA" }))
    mocks.resolve6.mockResolvedValue(["2606:4700:4700::1111"])
    mocks.fetch.mockResolvedValue(htmlResponse("Inicio"))
    await expect(safeFetch("empresa.cl")).resolves.toMatchObject({ html: "Inicio" })
    const [[lookup]] = mocks.connect.mock.calls
    const callback = vi.fn()
    lookup("empresa.cl", { all: true }, callback)
    expect(callback).toHaveBeenCalledWith(null, [{ address: "2606:4700:4700::1111", family: 6 }])
  })

  it("validates DNS on redirects, including redirects back to the same hostname", async () => {
    mocks.resolve4.mockResolvedValueOnce(["93.184.215.14"]).mockResolvedValueOnce(["127.0.0.1"])
    mocks.fetch.mockResolvedValue(new Response(null, { status: 302, headers: { location: "/next" } }))
    await expect(safeFetch("empresa.cl")).rejects.toThrow("non-public IP")
    expect(mocks.resolve4).toHaveBeenCalledTimes(2)
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
  })

  it("blocks a redirect to a local destination before a second DNS lookup", async () => {
    mocks.fetch.mockResolvedValue(new Response(null, {
      status: 302, headers: { location: "http://169.254.169.254/" },
    }))
    await expect(safeFetch("empresa.cl")).rejects.toThrow("public DNS hostname")
    expect(mocks.resolve4).toHaveBeenCalledTimes(1)
  })

  it("follows at most three redirects", async () => {
    mocks.fetch.mockResolvedValue(new Response(null, { status: 302, headers: { location: "/next" } }))
    await expect(safeFetch("empresa.cl")).rejects.toThrow("Too many redirects")
    expect(mocks.fetch).toHaveBeenCalledTimes(4)
    expect(mocks.destroy).toHaveBeenCalledTimes(4)
  })

  it("rejects non-HTML page responses and cuts off oversized streams", async () => {
    mocks.fetch.mockResolvedValueOnce(plainResponse("Contenido")).mockResolvedValueOnce(htmlResponse("a".repeat(1_500_001)))
    await expect(safeFetch("empresa.cl")).rejects.toThrow("content type")
    await expect(safeFetch("empresa.cl")).rejects.toThrow("size limit")
    expect(mocks.destroy).toHaveBeenCalledTimes(2)
  })

  it("stops DNS resolution before connecting when canceled", async () => {
    const controller = new AbortController()
    mocks.resolve4.mockImplementationOnce(async () => {
      controller.abort()
      return ["93.184.215.14"]
    })
    await expect(safeFetch("empresa.cl", { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" })
    expect(mocks.cancel).toHaveBeenCalled()
    expect(mocks.fetch).not.toHaveBeenCalled()
  })
})

describe("robots.txt", () => {
  it("selects and combines specific groups, matches the longest rule and prefers Allow on a tie", () => {
    const rules = parseRobots(`
      User-agent: *
      Disallow: /
      User-agent: SomeBot
      User-agent: NUVANZAXRAY
      Disallow: /private
      Allow: /private/public
      User-agent: NuvanzaXRay
      Disallow: /private/public/raw
      Disallow: /equal
      Allow: /equal # Use this rule on a tie.
    `)
    expect(isRobotsPathAllowed(rules, "/")).toBe(true)
    expect(isRobotsPathAllowed(rules, "/private")).toBe(false)
    expect(isRobotsPathAllowed(rules, "/private/public")).toBe(true)
    expect(isRobotsPathAllowed(rules, "/private/public/raw")).toBe(false)
    expect(isRobotsPathAllowed(rules, "/equal")).toBe(true)
  })

  it("supports wildcards, end anchors, empty rules, query strings and encoded paths", () => {
    const rules = parseRobots(`
      User-agent: *
      Disallow:
      Disallow: /private/*.pdf$
      Disallow: /search?q=
      Disallow: /café
      Disallow: /%70rofile
    `)
    expect(isRobotsPathAllowed(rules, "/")).toBe(true)
    expect(isRobotsPathAllowed(rules, "/private/file.pdf")).toBe(false)
    expect(isRobotsPathAllowed(rules, "/private/file.pdf?p=1")).toBe(true)
    expect(isRobotsPathAllowed(rules, "/search?q=nuvanza")).toBe(false)
    expect(isRobotsPathAllowed(rules, "/caf%C3%A9")).toBe(false)
    expect(isRobotsPathAllowed(rules, "/profile")).toBe(false)
    expect(isRobotsPathAllowed(rules, "/Profile")).toBe(true)
  })

  it("deduplicates robots requests within a crawl and checks redirected paths", async () => {
    const cache: RobotsCache = new Map()
    mocks.fetch.mockResolvedValueOnce(plainResponse("User-agent: *\nDisallow: /blocked"))
    expect(await Promise.all([
      robotsAllowed("empresa.cl/allowed", cache),
      robotsAllowed("empresa.cl/blocked", cache),
    ])).toEqual([true, false])
    mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "/blocked" } }))
    await expect(safeFetch("empresa.cl/allowed", { robotsCache: cache })).rejects.toThrow("disallowed")
    expect(mocks.fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://empresa.cl/robots.txt", "https://empresa.cl/allowed",
    ])
  })

  it.each([404, 429])("allows paths on an HTTP %s response", async (status) => {
    mocks.fetch.mockResolvedValue(new Response(null, { status }))
    await expect(robotsAllowed("empresa.cl/about")).resolves.toBe(true)
  })

  it("limits access to the homepage after a server error or timeout", async () => {
    mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
    const cache: RobotsCache = new Map()
    await expect(robotsAllowed("empresa.cl/", cache)).resolves.toBe(true)
    await expect(robotsAllowed("empresa.cl/about", cache)).resolves.toBe(false)
    await expect(robotsAllowed("empresa.cl/?q=test", cache)).resolves.toBe(false)

    mocks.fetch.mockRejectedValue(new DOMException("Timed out", "TimeoutError"))
    await expect(robotsAllowed("otra.cl/about", cache)).resolves.toBe(false)
    await expect(robotsAllowed("otra.cl/", cache)).resolves.toBe(true)
  })
})

describe("extractPage", () => {
  it("collects metadata and visible text, and only links in the same registrable domain", () => {
    const page = extractPage(`
      <!doctype html><head><TITLE>Prueba &amp; análisis</TITLE>
      <META content="Santiago &gt; Chile" NAME=description><meta name='generator' content='WordPress 6'>
      <style>.secret { color: red }</style></head><body>
      <h1>Nu<span>van</span>za</h1><h2>Servicios &ntilde;</h2>
      <script>const demo = "<h1>Secreto</h1>"</script>
      <noscript>Sin scripts</noscript><svg><svg><title>Alterno</title></svg><text>Ícono</text></svg>
      <iframe>Marco</iframe><template><p>Plantilla</p></template><!-- comentario -->
      <p>Ayudamos&nbsp;a empresas. <a href='/equipo#historia'><span>Conoce</span> al equipo</a>
      <a href="//shop.empresa.cl/info">Tienda</a><a href="/equipo">Duplicado</a>
      <a href="https://externa.cl">Externo</a><a href="mailto:demo@empresa.cl">Correo</a></p>
    `, "https://www.empresa.cl/servicios")
    expect(page).toMatchObject({
      title: "Prueba & análisis", description: "Santiago > Chile", generator: "WordPress 6",
      headings: [{ level: 1, text: "Nuvanza" }, { level: 2, text: "Servicios ñ" }],
      text: "Nuvanza Servicios ñ Ayudamos a empresas. Conoce al equipo TiendaDuplicado ExternoCorreo",
      links: [
        { url: "https://www.empresa.cl/equipo", text: "Conoce al equipo" },
        { url: "https://shop.empresa.cl/info", text: "Tienda" },
      ],
    })
    expect(SitePageSchema.safeParse(page).success).toBe(true)
  })

  it("limits visible text and suppresses unterminated raw markup", () => {
    const page = extractPage(`<p>${"a".repeat(15_000)}</p><script>hidden`, "empresa.cl")
    expect(page.text).toHaveLength(12_000)
    expect(extractPage("visible<style>hidden", "empresa.cl").text).toBe("visible")
  })
})
