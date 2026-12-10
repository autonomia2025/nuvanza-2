import { z } from "zod"
import { TechSignalSchema, type SitePage, type SiteHeaders, type TechSignal } from "../schemas"

type Fingerprint = [name: string, category: string, pattern?: RegExp, headers?: (keyof SiteHeaders)[], headerPattern?: RegExp]

const signatures: Fingerprint[] = [
  ["WordPress", "CMS", /wp-content\/|wp-includes\/|WordPress\s+\d/i, ["x-generator"], /WordPress/i],
  ["WooCommerce", "Comercio electrónico", /woocommerce(?:-layout|_params|\/)|wc-blocks|wc-ajax=/i],
  ["Shopify", "Comercio electrónico", /cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i],
  ["VTEX", "Comercio electrónico", /vtexassets\.com|vteximg\.com\.br|vtexcommercestable\.com\.br|__VTEX_IO__/i],
  ["Magento", "Comercio electrónico", /Magento_(?:Catalog|Checkout)|mage\/cookies|text\/x-magento-init/i],
  ["PrestaShop", "Comercio electrónico", /var\s+prestashop\s*=|prestashop\.on\(|<meta[^>]+generator[^>]+prestashop/i],
  ["Wix", "CMS", /static\.wixstatic\.com|wix-thunderbolt|wix-data/i],
  ["Squarespace", "CMS", /static\d?\.squarespace\.com|squarespace-cdn\.com|Squarespace\.afterBodyLoad/i],
  ["Webflow", "CMS", /data-wf-(?:site|page)=|webflow\.js|website-files\.com/i],
  ["Jumpseller", "Comercio electrónico", /jumpseller\.(?:com|cl)|jumpseller-assets|Jumpseller\./i],
  ["Next.js", "Framework", /\/_next\/(?:static|image)|__NEXT_DATA__|self\.__next_f/i, ["x-powered-by"], /^Next\.js$/i],
  ["Nuxt", "Framework", /\/_nuxt\/|__NUXT_DATA__|window\.__NUXT__/i, ["x-powered-by"], /nuxt/i],
  ["React", "Framework", /(?:unpkg\.com|jsdelivr\.net)\/[^"']*react(?:-dom)?@|data-reactroot\b|react(?:-dom)?\.production\.min\.js/i],
  ["Angular", "Framework", /ng-version=["']|angular(?:\.min)?\.js|\bng-app=/i],
  ["GA4", "Analítica", /(?:gtag\/js\?id=|gtag\(['"]config['"],\s*['"])G-[A-Z0-9]{4,}/i],
  ["GTM", "Analítica", /googletagmanager\.com\/(?:gtm\.js|ns\.html)\?id=GTM-/i],
  ["Meta Pixel", "Analítica", /connect\.facebook\.net\/[^"']+\/fbevents\.js|facebook\.com\/tr\?id=/i],
  ["Hotjar", "Analítica", /static\.hotjar\.com\/|script\.hotjar\.com\/|_hjSettings/i],
  ["Clarity", "Analítica", /clarity\.ms\/tag\/|clarity\.ms\/s\//i],
  ["LinkedIn Insight", "Analítica", /snap\.licdn\.com\/li\.lms-analytics|_linkedin_partner_id/i],
  ["HubSpot", "CRM y marketing", /js\.(?:hs-scripts|hsforms|hs-analytics|hubspot)\.com|hbspt\.forms\.create/i],
  ["Salesforce/Pardot", "CRM y marketing", /pi\.pardot\.com\/|pardot\.com\/pd\.js|salesforceliveagent\.com\//i],
  ["RD Station", "CRM y marketing", /(?:d335luupugsy2\.cloudfront\.net|rdstation\.com\.br)\/js\/loader-scripts|rdstation\.com\.br\/js\//i],
  ["Mailchimp", "CRM y marketing", /list-manage\.com\/subscribe|chimpstatic\.com\/mcjs|mailchimp\.com\/mc-validate/i],
  ["ActiveCampaign", "CRM y marketing", /trackcmp\.net\/|activehosted\.com\/f\/|diffuser-cdn\.app-us1\.com/i],
  ["Zendesk", "Soporte", /static\.zdassets\.com\/ekr|zE\(['"]webWidget|zendesk\.com\/embeddable/i],
  ["Intercom", "Soporte", /widget\.intercom\.io\/widget|js\.intercomcdn\.com|window\.intercomSettings/i],
  ["Tawk.to", "Soporte", /embed\.tawk\.to\/|Tawk_API/i],
  ["Drift", "Soporte", /js\.driftt\.com\/|drift\.load\(/i],
  ["JivoChat", "Soporte", /(?:code\.jivosite\.com|jivochat\.com)\/widget|jivo_api\./i],
  ["WhatsApp", "Soporte", /wa\.me\/|(?:api|web)\.whatsapp\.com\/|whatsapp:\/\//i],
  ["Webpay/Transbank", "Pagos", /webpay(?:3g)?\.(?:transbank\.cl|cl)\/|transbank\.cl\/webpay/i],
  ["MercadoPago", "Pagos", /sdk\.mercadopago\.com\/|mercadopago\.(?:cl|com(?:\.ar)?)\/checkout/i],
  ["Flow", "Pagos", /flow\.cl\/(?:app\/)?(?:web|api\/payment|btn|pay)(?:[/"'?]|$)/i],
  ["Stripe", "Pagos", /js\.stripe\.com\/v[23]|buy\.stripe\.com\/|checkout\.stripe\.com\//i],
  ["PayPal", "Pagos", /paypal\.com\/(?:sdk\/js|checkoutnow)|paypalobjects\.com\/api\/checkout/i],
  ["Cloudflare", "Infraestructura", /\/cdn-cgi\/(?:scripts|challenge-platform)/i, ["server", "cf-ray"], /cloudflare|^[\da-f]{8,}-[a-z]{3}$/i],
  ["Vercel", "Infraestructura", undefined, ["server", "x-vercel-id"], /vercel|^[a-z]{3}\d+::/i],
  ["Netlify", "Infraestructura", undefined, ["server", "x-nf-request-id"], /netlify|^[0-9A-HJKMNP-TV-Z]{20,}$/i],
  ["AWS CloudFront", "Infraestructura", undefined, ["x-amz-cf-id", "via", "server"], /cloudfront|^[\w=-]{30,}$/i],
  ["Calendly", "Reservas", /assets\.calendly\.com\/|calendly\.com\/[a-z\d_-]+|calendly-inline-widget/i],
  ["Reservo", "Reservas", /(?:reservo\.cl|reservo\.io)\/(?:agenda|reserva|widget|booking)|agenda\.reservo\.cl\//i],
  ["AgendaPro", "Reservas", /(?:agendapro\.com|agendapro\.cl)\/(?:widget|booking|cl|sucursal)|agendapro\.site\//i],
]

export function detectTechnology(page: SitePage, html: string, sourceId: string): TechSignal[] {
  return signatures.flatMap(([name, category, pattern, headers = [], headerPattern]) => {
    const header = headers.find((key) => headerPattern?.test(page.headers?.[key] ?? ""))
    const match = pattern?.exec(html)
    if (!header && !match) return []
    const evidence = header
      ? { pattern: `${header} · ${headerPattern?.source}`, location: "header" }
      : { pattern: pattern?.source.slice(0, 160), location: "html" }
    return [TechSignalSchema.parse({ name, category, evidence, url: page.url, sourceIds: [sourceId] })]
  })
}

export function technology(pages: { technology: TechSignal[] }[]) {
  const byName = new Map<string, TechSignal>()
  // First occurrence is the highest-priority page in the crawl.
  for (const signal of pages.flatMap((page) => page.technology)) {
    if (!byName.has(signal.name)) byName.set(signal.name, signal)
  }
  return z.array(TechSignalSchema).max(30).parse([...byName.values()].slice(0, 30))
}
