import { CapabilityAssessmentSchema, CapabilityMatrixSchema, type CapabilityAssessment, type Competitor, type SitePage } from "../schemas"

const definitions = [
  ["online_store", "Tienda online o carrito", /(?:add[-_ ]to[-_ ]cart|wc-block-cart|\/cart(?:["'/\s?]|$)|carrito de compras|agregar al carrito|añadir al carrito)/i],
  ["online_booking", "Reserva online", /(?:calendly\.com\/|agendapro\.com\/|reservo\.cl\/|agendar (?:una |tu )?(?:cita|hora)|reservar (?:una |tu )?hora|data-booking)/i],
  ["live_chat", "Chat en vivo", /(?:widget\.intercom\.io|embed\.tawk\.to|jivosite\.com\/|client\.crisp\.chat|static\.zdassets\.com\/ekr|js\.driftt\.com|livechatinc\.com)/i],
  ["whatsapp", "WhatsApp", /(?:wa\.me\/|api\.whatsapp\.com\/|web\.whatsapp\.com\/|whatsapp:\/\/)/i],
  ["contact_form", "Formulario de contacto", /(?:<form\b[^>]*(?:contact|wpcf7|wpforms)|wpcf7-form|data-form-type=["']contact)/i],
  ["client_portal", "Portal de clientes o acceso", /(?:href=["'][^"']*\/(?:login|acceso|mi-cuenta|portal-clientes|iniciar-sesion|account)(?:[/"'?]|$)|portal de clientes)/i],
  ["blog_news", "Blog o noticias", /(?:href=["'][^"']*\/(?:blog|news|noticias|novedades)(?:[/"'?]|$))/i],
  ["newsletter", "Suscripción a newsletter", /(?:<form\b[^>]*(?:newsletter|subscribe|list-manage\.com)|suscr[ií]bete (?:al|a nuestro) (?:boletín|newsletter))/i],
  ["pricing", "Página de precios", /(?:href=["'][^"']*\/(?:precios|pricing|tarifas)(?:[/"'?]|$))/i],
  ["multi_language", "Sitio multilingüe", /(?:hreflang=["'](?!x-default)[a-z]{2}(?:-[a-z]{2})?["']|weglot-switcher|wpml-ls)/i],
  ["site_search", "Buscador interno", /(?:<input\b[^>]*type=["']search|<form\b[^>]*role=["']search|<form\b[^>]*action=["'][^"']*\/search(?:["'/?]|$))/i],
  ["job_board", "Bolsa de trabajo", /(?:href=["'][^"']*\/(?:careers|trabaja-con-nosotros|empleos|vacantes|jobs)(?:[/"'?]|$)|jobs\.lever\.co\/|boards\.greenhouse\.io\/)/i],
  ["app_store", "Enlaces a aplicaciones", /(?:apps\.apple\.com\/[^"']+\/app\/|play\.google\.com\/store\/apps\/details)/i],
] as const

export type Capabilities = Record<string, CapabilityAssessment>
export const unknownCapability: CapabilityAssessment = { status: "unknown", evidence: [] }

export function detectCapabilities(page: SitePage, html: string, sourceId: string): Capabilities {
  return Object.fromEntries(definitions.map(([key, label, pattern]) => {
    const contactFields = key === "contact_form" && [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)]
      .find(([form]) => /<textarea\b/i.test(form) && /(?:type=["']email|name=["']email)/i.test(form))
    const languages = key === "multi_language"
      ? new Set([...html.matchAll(/hreflang=["']([a-z]{2})(?:-[a-z]{2})?["']/gi)].map((match) => match[1].toLowerCase()))
      : undefined
    const matched = (languages && languages.size < 2 ? /weglot-switcher|wpml-ls/i : pattern).exec(html)
    const evidencePattern = contactFields ? "formulario con correo y mensaje"
      : matched ? (matched[0].length <= 55 && !matched[0].includes("?") ? matched[0] : pattern.source.slice(0, 120)) : undefined
    return [key, CapabilityAssessmentSchema.parse(evidencePattern ? {
      status: "observed",
      evidence: [{ kind: "observed", text: label, sourceIds: [sourceId], rationale: `Patrón «${evidencePattern}» en ${page.url}` }],
    } : { status: "not_observed", evidence: [] })]
  }))
}

export function mergeCapabilities(pages: Capabilities[]): Capabilities {
  return Object.fromEntries(definitions.map(([key]) => {
    const evidence = pages.flatMap((page) => page[key]?.evidence ?? []).slice(0, 10)
    return [key, evidence.length ? { status: "observed", evidence }
      : pages.length ? { status: "not_observed", evidence: [] } : unknownCapability]
  }))
}

export function capabilityMatrix(company: Capabilities, competitors: Competitor[]) {
  return CapabilityMatrixSchema.parse({
    rows: Object.fromEntries(definitions.map(([key, label]) => [key, {
      label, company: company[key] ?? unknownCapability,
      competitors: Object.fromEntries(competitors.map((competitor) => [
        competitor.id, competitor.capabilities[key] ?? unknownCapability,
      ])),
    }])),
  })
}
