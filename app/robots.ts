import type { MetadataRoute } from "next"
import { SITE_URL } from "../lib/site"

// Search engines that honour X-Robots-Tag may fetch reports so they see their
// noindex header; every other crawler is kept out of reports entirely.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: ["Googlebot", "Bingbot"], allow: "/", disallow: ["/api/"] },
      { userAgent: "*", allow: "/", disallow: ["/api/", "/xray/r/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
