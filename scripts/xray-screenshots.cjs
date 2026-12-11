const assert = require("node:assert/strict")
const { mkdir } = require("node:fs/promises")
const { join } = require("node:path")
const { chromium } = require("playwright")

const origin = process.env.XRAY_SCREENSHOT_URL ?? "http://127.0.0.1:3100"
const directory = "docs/capturas-xray"
const sections = ["resumen", "competencia", "industria", "oportunidades", "soluciones", "roadmap", "fuentes"]

async function main() {
  await mkdir(directory, { recursive: true })
  const browser = await chromium.launch()
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 960 },
        isMobile: width === 390,
        hasTouch: width === 390,
        reducedMotion: "reduce",
      })
      const errors = []
      page.on("pageerror", (error) => errors.push(error.message))
      page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()) })

      async function visit(path) {
        const response = await page.goto(new URL(path, origin).href)
        assert.equal(response.status(), 200, path)
        await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" })
        await page.evaluate(() => document.fonts.ready)
      }

      async function capture(name, { fullPage = false, locator } = {}) {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
        assert.equal(overflow, false, `${name} at ${width}px overflows horizontally`)
        const options = { path: join(directory, `${name}-${width}.jpg`), type: "jpeg", quality: 80, caret: "initial" }
        if (locator) await locator.screenshot(options)
        else await page.screenshot({ ...options, fullPage })
      }

      await visit("/#x-ray")
      const entry = page.locator("#x-ray")
      await entry.scrollIntoViewIfNeeded()
      await entry.locator("img").evaluateAll((images) => Promise.all(images.map((image) => image.decode())))
      await capture("landing", { locator: entry })
      await entry.getByRole("textbox").fill("https://empresa.cl/ruta?a=1")
      await entry.getByRole("button", { name: "Iniciar X-Ray" }).click()
      await page.waitForURL((url) => url.pathname === "/xray" && url.searchParams.get("url") === "https://empresa.cl/ruta?a=1")
      await page.getByRole("textbox", { name: "Sitio web de tu empresa" }).waitFor()

      await page.goto(new URL("/?xray=empresa.cl", origin).href, { waitUntil: "commit" })
      await page.waitForURL((url) => url.pathname === "/xray" && url.searchParams.get("url") === "empresa.cl")
      assert.equal(await page.getByRole("textbox", { name: "Sitio web de tu empresa" }).inputValue(), "empresa.cl")
      await visit("/xray")
      await capture("entrada")

      await visit("/xray/r/demo")
      const nav = page.getByRole("navigation", { name: "Secciones del informe" })
      async function select(section) {
        const tab = nav.locator(`a[href="#${section}"]`)
        await tab.click()
        await page.waitForFunction((id) => document.querySelector(`a[href="#${id}"][aria-current]`) !== null
          && !document.getElementById(id).hidden, section)
      }
      for (const section of sections) {
        if (section !== "resumen") await select(section)
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
          window.scrollTo(0, 0)
          resolve()
        })))
        await capture(section, { fullPage: true })
      }

      await select("resumen")
      await page.locator("#resumen a[href='#fuente-1']").first().click()
      await page.locator("#fuente-1").waitFor()
      await select("soluciones")
      await page.getByRole("button", { name: "Abrir demostración" }).click()
      const prototype = page.getByRole("region", { name: "Demostración conceptual", exact: true }).last()
      await prototype.getByText("Paso 1 de 2", { exact: true }).waitFor()
      assert.equal(await prototype.getByRole("button", { name: "Reproducir" }).getAttribute("aria-pressed"), "false")
      if (width === 1440) await prototype.scrollIntoViewIfNeeded()
      await capture("prototipo")
      await prototype.getByRole("button", { name: "Siguiente" }).click()
      await prototype.getByText("Paso 2 de 2", { exact: true }).waitFor()
      await prototype.getByRole("link", { name: "Separar las cotizaciones", exact: false }).click()
      await page.locator("#oportunidades").waitFor()
      assert.deepEqual(errors, [], `Browser errors at ${width}px`)
      await page.close()
    }
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
