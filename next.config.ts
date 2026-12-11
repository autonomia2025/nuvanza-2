import type { NextConfig } from "next"
import { withWorkflow } from "workflow/next"

const planFiles = ["./lib/xray/plan/fonts/**/*", "./public/assets/logo-light.png", "./docs/xray/plan-30-dias/contenido-fundador.md"]

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: {
    "/api/xray/runs/*/lead": planFiles,
    "/xray/r/*/plan": planFiles,
  },
  experimental: { useTypeScriptCli: false, workerThreads: true },
  async redirects() {
    // Public pages of the previous nuvanza.cl site that Google still has indexed.
    // Permanent redirects pass their ranking to the closest page of the new site.
    return [
      { source: "/conoce-a-sofia", destination: "/xray", permanent: true },
      { source: "/demo", destination: "/xray", permanent: true },
      { source: "/a-quien-le-hablaria", destination: "/xray", permanent: true },
      { source: "/fuentes-de-datos", destination: "/privacidad", permanent: true },
      { source: "/registro", destination: "/#contacto", permanent: true },
      { source: "/entrar", destination: "/", permanent: true },
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/index.html" }],
      afterFiles: [],
      fallback: [],
    }
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Only www.nuvanza.cl is canonical: keep *.vercel.app copies out of search results.
        source: "/:path*",
        has: [{ type: "host", value: "(?<vercelHost>.+)\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/xray/r/:slug/:document(plan)?",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/xray",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ]
  },
}

export default withWorkflow(config)
