const assert = require("node:assert/strict")
const { mkdir } = require("node:fs/promises")
const { join } = require("node:path")
const { chromium } = require("playwright")

const origin = process.env.XRAY_SCREENSHOT_URL ?? "http://127.0.0.1:3100"
const directory = process.env.XRAY_SCREENSHOT_DIR ?? "docs/capturas-xray"
const sections = ["resumen", "competencia", "industria", "oportunidades", "soluciones", "roadmap", "fuentes"]

async function assertSceneFits(deck, name, mobile) {
  const bounds = await deck.evaluate((element) => {
    const panel = element.querySelector('[aria-label="Hallazgos de la escena"]')
    const findings = panel.firstElementChild
    const controls = element.querySelector("footer").getBoundingClientRect()
    return {
      headingTop: element.querySelector("h1").getBoundingClientRect().top,
      findingsBottom: findings.getBoundingClientRect().bottom,
      controlsTop: controls.top,
      controlsBottom: controls.bottom,
      controlsHeight: controls.height,
      viewportHeight: window.innerHeight,
      overflow: panel.scrollHeight - panel.clientHeight,
      pageOverflow: document.documentElement.scrollHeight - window.innerHeight,
    }
  })
  assert.ok(bounds.headingTop >= 0 && bounds.findingsBottom <= bounds.controlsTop,
    `${name} exceeds the space above the controls: ${JSON.stringify(bounds)}`)
  assert.ok(bounds.overflow <= 1, `${name} scrolls the findings by ${bounds.overflow}px`)
  assert.ok(bounds.controlsBottom <= bounds.viewportHeight + 1 && bounds.pageOverflow <= 1, `${name} scrolls the page`)
  if (mobile) assert.ok(bounds.controlsHeight <= 64, `${name} mobile controls exceed 64px`)
}

async function assertCountLabelsFit(counts, name) {
  const labels = counts.locator("dt")
  assert.equal(await labels.count(), 4, `${name} must show four counts`)
  const clipped = await labels.evaluateAll((elements) => elements.flatMap((label) => {
    const range = document.createRange()
    range.selectNodeContents(label)
    return range.getClientRects().length !== 1 || label.scrollWidth > label.clientWidth + 1 ? [label.textContent] : []
  }))
  assert.deepEqual(clipped, [], `${name} has clipped or wrapped count labels`)
}

async function main() {
  await mkdir(directory, { recursive: true })
  const browser = await chromium.launch()
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 960 },
        isMobile: width === 390,
        hasTouch: width === 390,
        reducedMotion: "no-preference",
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

      for (let scene = 1; scene <= 8; scene++) {
        // Revisit identity after the technology checkpoint to include the observed chips.
        await visit(`/xray?replay=demo&scene=${scene === 2 ? 3 : scene}`)
        if (scene === 2) {
          await page.getByRole("button", { name: "Escena anterior" }).click()
          await page.getByRole("heading", { name: "Tecnología observada" }).waitFor()
        }
        const deck = page.locator(`main[data-scene="${scene}"]`)
        await deck.waitFor()
        await deck.locator("picture img").evaluate((image) => image.decode())
        await deck.evaluate(async (element) => {
          await Promise.allSettled(element.getAnimations({ subtree: true }).map((animation) => animation.finished))
        })
        await deck.locator("[data-rendered]").waitFor({ timeout: 1500 }).catch(() => {
          // The static sculpture is the supported fallback on machines without WebGL.
        })
        const name = `Scene ${scene} at ${width}px`
        await assertSceneFits(deck, name, width === 390)
        if (scene === 6) {
          assert.equal(await deck.locator("article").count(), 3, `${name} shows three opportunities`)
          await deck.getByText("+2 más en tu informe", { exact: true }).waitFor()
        }
        if (scene === 8) await assertCountLabelsFit(deck.locator("dl"), name)
        await capture(`escena-${scene}`)
      }
      const live = page.getByRole("button", { name: "En vivo", exact: true })
      assert.equal(await live.count(), 0, "The latest scene has no jump button")
      await page.keyboard.press("ArrowLeft")
      await page.locator('main[data-scene="7"]').waitFor()
      await live.click()
      await page.locator('main[data-scene="8"]').waitFor()
      await page.getByRole("link", { name: "Agendar una sesión estratégica" }).click()
      await page.waitForURL("**/xray/r/demo#sesion-estrategica")

      if (width === 390) {
        await page.setViewportSize({ width, height: 390 })
        await visit("/xray?replay=demo&scene=3")
        const panel = page.getByRole("region", { name: "Hallazgos de la escena" })
        await page.locator('[data-scroll-after="true"]').waitFor()
        await panel.focus()
        await page.keyboard.press("End")
        await page.locator('[data-scroll-before="true"][data-scroll-after="false"]').waitFor()
        assert.equal(await page.evaluate(() => window.scrollY), 0, "Short viewports scroll inside the panel")
        await page.setViewportSize({ width, height: 844 })
      }
      await visit("/xray?replay=demo&scene=8")
      await page.getByRole("link", { name: "Ver la demostración" }).click()
      await page.locator("#demostracion").waitFor()

      await visit("/xray/r/demo")
      await assertCountLabelsFit(page.locator("main header dl"), `Report cover at ${width}px`)
      await capture("portada")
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
        await capture(section, { locator: page.locator(`#${section}`) })
      }

      await select("resumen")
      await page.locator("#resumen a[href='#fuente-1']").first().click()
      await page.locator("#fuente-1").waitFor()
      await select("oportunidades")
      const point = page.locator('figure a[href^="#oportunidad-"]').first()
      const opportunity = page.locator(await point.getAttribute("href"))
      await point.click()
      await opportunity.and(page.locator("[open]")).waitFor()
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
      const closing = page.locator("#sesion-estrategica")
      await closing.scrollIntoViewIfNeeded()
      await capture("cierre", { locator: closing })
      const email = closing.getByText("Recibe tu informe y tu plan de acción de 30 días", { exact: true })
      const booking = closing.getByRole("link", { name: "Agendar una sesión estratégica sin costo" })
      const [emailBox, bookingBox] = await Promise.all([email.boundingBox(), booking.boundingBox()])
      if (width >= 1024) assert.ok(emailBox.x >= bookingBox.x + bookingBox.width, "Email card is in the right column")
      else assert.ok(emailBox.y >= bookingBox.y + bookingBox.height, "Email card is stacked on mobile")
      await email.click()
      await closing.getByRole("textbox", { name: "Correo profesional" }).waitFor()
      await capture("cierre-correo", { locator: closing })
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
