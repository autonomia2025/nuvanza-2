import { SlugSchema } from "./api-input"
import type { Store } from "./store"

export async function findVisibleRun(store: Store, slug: string) {
  if (!SlugSchema.safeParse(slug).success) return undefined
  const run = await store.getRunBySlug(slug)
  if (run && Date.parse(run.expiresAt) > Date.now()) return run
}
