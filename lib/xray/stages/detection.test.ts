import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { extractPage } from "../extract-page"
import { capabilityMatrix, detectCapabilities, mergeCapabilities } from "./capabilities"
import { detectTechnology, technology } from "./technology"

const html = readFileSync(new URL("../fixtures/company.html", import.meta.url), "utf8")
const page = { ...extractPage(html, "https://cordillera.cl"), headers: { "cf-ray": "abc0123456789012-SCL" } }

describe("website signatures", () => {
  it("detects observable capabilities and identifies their source with evidence", () => {
    const capabilities = detectCapabilities(page, html, "S1")
    for (const key of ["online_store", "live_chat", "whatsapp", "contact_form", "client_portal", "blog_news", "pricing", "multi_language", "site_search"]) {
      expect(capabilities[key].status).toBe("observed")
      expect(capabilities[key].evidence[0].sourceIds).toEqual(["S1"])
      expect(capabilities[key].evidence[0].rationale).toContain(page.url)
    }
    expect(capabilities.online_booking.status).toBe("not_observed")
    expect(mergeCapabilities([]).online_booking.status).toBe("unknown")
    expect(capabilityMatrix(capabilities, []).rows.pricing.company.status).toBe("observed")
  })

  it("requires two language declarations or a language widget and detects real forms", () => {
    const result = detectCapabilities(page, '<link rel="alternate" hreflang="es"><form><input type="email"><textarea></textarea></form>', "S1")
    expect(result.multi_language.status).toBe("not_observed")
    expect(result.contact_form.status).toBe("observed")
  })

  it("recognizes code signatures and response headers without using plain vendor names", () => {
    const signals = detectTechnology(page, html + "<p>Salesforce, Stripe, Shopify</p>", "S1")
    expect(signals.map(({ name }) => name)).toEqual(["WordPress", "WooCommerce", "GTM", "Intercom", "WhatsApp", "Cloudflare"])
    expect(signals.at(-1)).toMatchObject({ evidence: { location: "header" }, sourceIds: ["S1"] })
    expect(technology([{ technology: signals }, { technology: signals }])).toEqual(signals)
  })
})
