import type { Citation } from "./openrouter"
import { SourceSchema, type Source } from "./schemas"
import type { StoredSource } from "./store"
import { normalizeTarget } from "./url-safety"

export function publicUrl(input: string, removeQuery = false) {
  const parsed = new URL(normalizeTarget(input).url)
  if (removeQuery) parsed.search = ""
  else for (const name of [...parsed.searchParams.keys()]) {
    if (/^(?:utm_|ref$|fbclid$|gclid$)|(?:key|token|password|secret|auth|session|signature)/i.test(name)) {
      parsed.searchParams.delete(name)
    }
  }
  return parsed.href
}

export function citationKey(url: string) {
  const parsed = new URL(publicUrl(url))
  return `${parsed.host.replace(/^www\./i, "")}${parsed.pathname.replace(/\/$/, "")}${parsed.search}`
}

export class SourceRegistry {
  private readonly items: Map<string, StoredSource>

  constructor(initial: StoredSource[] = []) {
    this.items = new Map(initial.map((source) => [source.id, source]))
  }

  add(source: StoredSource) {
    SourceSchema.parse(Object.fromEntries(Object.entries(source).filter(([key]) => key !== "excerpt")))
    this.items.set(source.id, source)
    return source
  }

  get(id: string) { return this.items.get(id) }

  list() {
    return [...this.items.values()].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
  }

  addCitations(citations: Citation[], start: number) {
    const matches = new Map<string, StoredSource>()
    for (const citation of citations.slice(0, 5)) {
      try {
        const url = publicUrl(citation.url)
        const key = citationKey(url)
        if (matches.has(key)) continue
        const source = this.add({
          id: `S${start + matches.size}`, url, title: citation.title?.trim().slice(0, 160) || new URL(url).hostname,
          excerpt: citation.content,
          origin: "web_search", retrievedAt: new Date().toISOString(),
        })
        matches.set(key, source)
      } catch {
        // Invalid or non-public-looking annotations are unusable as evidence.
      }
    }
    return matches
  }
}

export function publicSources(items: StoredSource[]): Source[] {
  return items.map(({ excerpt, ...source }) => source)
}
