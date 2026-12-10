import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Nuvanza X-Ray",
  robots: { index: false, follow: false },
}

export default function XRayPage() {
  return (
    <main>
      <h1>Nuvanza X-Ray</h1>
    </main>
  )
}
