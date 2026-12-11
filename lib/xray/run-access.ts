import { SlugSchema } from "./api-input"
import type { Report } from "./schemas"
import type { Run, Store } from "./store"

export async function findVisibleRun(store: Store, slug: string) {
  if (!SlugSchema.safeParse(slug).success) return undefined
  const run = await store.getRunBySlug(slug)
  if (run && Date.parse(run.expiresAt) > Date.now()) return run
}

export function hasUnlockedReport(run: Run): run is Run & { report: Report } {
  return Boolean(run.unlockedAt && run.status === "completed" && run.report)
}
