import type { MetadataRoute } from "next"
import { SITE_URL } from "../lib/site"

// Only public marketing pages. Reports (/xray/r/*) are private and never listed.
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    { url: `${SITE_URL}/`, lastModified },
    { url: `${SITE_URL}/xray`, lastModified },
  ]
}
