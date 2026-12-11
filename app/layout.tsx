import type { Metadata } from "next"
import type { ReactNode } from "react"
import { SITE_NAME, SITE_URL } from "../lib/site"

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  icons: { icon: "/favicon.ico", apple: "/assets/apple-touch-icon.png" },
  manifest: "/site.webmanifest",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  )
}
