import type { Metadata } from "next"
import { Experience } from "./_components/experience"
import { Masthead } from "./_components/shared"

export const metadata: Metadata = {
  title: "Nuvanza X-Ray",
  description: "Investigación empresarial con IA sobre fuentes públicas.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function XRayPage({ searchParams }: { searchParams: Promise<{ url?: string | string[]; run?: string | string[] }> }) {
  const { url, run } = await searchParams
  const siteKey = process.env.TURNSTILE_SECRET_KEY ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined
  return <>
    <Masthead />
    <Experience initialUrl={typeof url === "string" ? url.slice(0, 2048) : ""}
      initialSlug={typeof run === "string" ? run.slice(0, 80) : ""} siteKey={siteKey} />
  </>
}
