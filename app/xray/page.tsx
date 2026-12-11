import type { Metadata } from "next"
import { emailOfferVisible, fixtureEnabled, resolveBookingUrl, type Scene } from "../../lib/xray/presentation"
import { Experience } from "./_components/experience"
import { Masthead } from "./_components/shared"
import { SITE_NAME, SITE_URL } from "../../lib/site"

type XRaySearchParams = Promise<{ url?: string | string[]; run?: string | string[]; replay?: string | string[]; scene?: string | string[] }>

const TITLE = "Nuvanza X-Ray · Diagnóstico gratis de tu empresa con IA"
const DESCRIPTION = "Ingresa el sitio web de tu empresa. X-Ray investiga tu negocio, competencia e industria con IA y fuentes públicas, y te muestra oportunidades. Gratis."

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  "@id": `${SITE_URL}/xray#app`,
  name: "Nuvanza X-Ray",
  url: `${SITE_URL}/xray`,
  description: DESCRIPTION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  inLanguage: "es-CL",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
  provider: { "@id": `${SITE_URL}/#organization` },
}

// The entry page is public. Any run, prefilled URL or replay is someone's own
// research and stays out of search results.
export async function generateMetadata({ searchParams }: { searchParams: XRaySearchParams }): Promise<Metadata> {
  const { url, run, replay, scene } = await searchParams
  const isPrivate = [url, run, replay, scene].some((value) => value !== undefined)
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/xray" },
    robots: isPrivate ? { index: false, follow: true } : { index: true, follow: true },
    referrer: "no-referrer",
    openGraph: {
      type: "website",
      url: "/xray",
      siteName: SITE_NAME,
      locale: "es_CL",
      title: "Nuvanza X-Ray · Mira tu empresa con otros ojos",
      description: DESCRIPTION,
      images: [{ url: "/og-xray.jpg", width: 1200, height: 630, alt: "Nuvanza X-Ray: mira tu empresa con otros ojos." }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Nuvanza X-Ray · Mira tu empresa con otros ojos",
      description: DESCRIPTION,
      images: ["/og-xray.jpg"],
    },
  }
}

export default async function XRayPage({ searchParams }: { searchParams: XRaySearchParams }) {
  const { url, run, replay, scene } = await searchParams
  if (replay === "demo" && fixtureEnabled(process.env)) {
    const [{ replayFrames, frameForScene }, { Replay }] = await Promise.all([
      import("../../lib/xray/review-fixture"), import("./_components/replay"),
    ])
    const target = typeof scene === "string" && /^[1-8]$/.test(scene) ? Number(scene) as Scene : undefined
    return <><Masthead /><Replay frames={replayFrames(Date.now())} initialScene={target}
      offer={{ emailOffer: true, bookingUrl: resolveBookingUrl(process.env.XRAY_BOOKING_URL) ?? "https://www.nuvanza.cl/#contacto" }}
      step={target ? frameForScene[target] : undefined} /></>
  }

  const siteKey = process.env.TURNSTILE_SECRET_KEY ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined
  const offer = { emailOffer: emailOfferVisible(process.env.XRAY_EMAIL_DELIVERY), bookingUrl: resolveBookingUrl(process.env.XRAY_BOOKING_URL),
    siteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY }
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <Masthead />
    <Experience initialUrl={typeof url === "string" ? url.slice(0, 2048) : ""}
      initialSlug={typeof run === "string" ? run.slice(0, 80) : ""} siteKey={siteKey} offer={offer} />
  </>
}
