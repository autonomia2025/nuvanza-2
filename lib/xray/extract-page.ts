import type { SitePage } from "./schemas"
import { normalizeTarget, resolveTargetReference } from "./url-safety"

const namedEntities = new Map(Object.entries({
  amp: "&", apos: "'", quot: '"', lt: "<", gt: ">", nbsp: " ",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", uuml: "ü", ntilde: "ñ",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Uuml: "Ü", Ntilde: "Ñ",
  ndash: "–", mdash: "—", hellip: "…", middot: "·", laquo: "«", raquo: "»",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", copy: "©", reg: "®", trade: "™",
}))
const blockTags = new Set([
  "address", "article", "aside", "blockquote", "br", "caption", "dd", "div", "dl", "dt", "fieldset",
  "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr",
  "li", "main", "nav", "ol", "p", "pre", "section", "table", "td", "th", "tr", "ul",
])
const rawTags = new Set(["script", "style", "noscript", "iframe", "title", "textarea"])

function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]{1,8}|#\d{1,10}|[a-z][a-z\d]{1,30});/gi, (entity, body: string) => {
    if (!body.startsWith("#")) return namedEntities.get(body) ?? entity
    const hex = body[1].toLowerCase() === "x"
    const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10)
    if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return "\uFFFD"
    return String.fromCodePoint(code)
  })
}

function collapse(text: string): string {
  return text.replace(/[\s\u0000-\u001f\u007f]+/gu, " ").trim()
}

function readAttributes(token: string): Map<string, string> {
  const attrs = new Map<string, string>()
  const start = token.search(/\s/u)
  if (start < 0) return attrs

  const attribute = /([^\s=/'"<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=`<>]+)))?/gu
  for (const match of token.slice(start, -1).matchAll(attribute)) {
    const key = match[1].toLowerCase()
    if (!attrs.has(key)) attrs.set(key, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ""))
  }
  return attrs
}

export function extractPage(html: string, url: string): SitePage {
  const target = normalizeTarget(url)
  const page: SitePage = { url: target.url, title: "", description: "", headings: [], text: "", links: [] }
  const visible: string[] = []
  const links = new Set<string>()
  const concealed: string[] = []
  let inHead = false
  let heading: { level: 1 | 2 | 3; chunks: string[] } | undefined
  let anchor: { href: string; chunks: string[] } | undefined

  function append(text: string) {
    if (concealed.length || inHead || !text) return
    visible.push(text)
    heading?.chunks.push(text)
    anchor?.chunks.push(text)
  }

  function finishHeading() {
    if (!heading) return
    const text = collapse(heading.chunks.join("")).slice(0, 300)
    if (text) page.headings.push({ level: heading.level, text })
    heading = undefined
  }

  function finishAnchor() {
    if (!anchor) return
    const { href, chunks } = anchor
    anchor = undefined
    if (href.startsWith("#")) return

    try {
      const link = resolveTargetReference(href, target.url)
      if (link.registrableDomain !== target.registrableDomain || links.has(link.url)) return
      page.links.push({ url: link.url, text: collapse(chunks.join("")).slice(0, 200) })
      links.add(link.url)
    } catch {
      // Ignore malformed, credentialed and non-web links.
    }
  }

  // The attribute alternatives keep delimiters inside quoted values out of the token boundaries.
  const tags = /<(?:!--[\s\S]*?(?:-->|$)|![^>]*>|\/?[a-z][\w:-]*(?:\s(?:[^"'<>]|"[^"]*"|'[^']*')*)?\/?>)/gi
  let cursor = 0
  for (let token = tags.exec(html); token; token = tags.exec(html)) {
    append(decodeEntities(html.slice(cursor, token.index)))
    const markup = token[0]
    cursor = tags.lastIndex
    const identity = markup.match(/^<(\/?)([\w:-]+)/i)
    if (!identity) continue

    const [, closing, name] = identity
    const tag = name.toLowerCase()
    if (tag === "svg" || tag === "template") {
      if (!closing && !markup.endsWith("/>")) concealed.push(tag)
      else if (closing && concealed.at(-1) === tag) concealed.pop()
      append(" ")
      continue
    }

    if (!closing && rawTags.has(tag)) {
      const endTag = new RegExp(`</${tag}(?=[\\s/>])[^>]*>`, "gi")
      endTag.lastIndex = cursor
      const end = endTag.exec(html)
      const contentEnd = end?.index ?? html.length
      if (!concealed.length && tag === "title" && !page.title) {
        page.title = collapse(decodeEntities(html.slice(cursor, contentEnd))).slice(0, 300)
      }
      if (tag === "textarea") append(decodeEntities(html.slice(cursor, contentEnd)))
      cursor = tags.lastIndex = end ? endTag.lastIndex : html.length
      append(" ")
      continue
    }
    if (concealed.length) continue

    if (tag === "head") inHead = !closing
    if (!closing && tag === "body") inHead = false
    if (!closing && tag === "meta") {
      const attrs = readAttributes(markup)
      const name = attrs.get("name")?.trim().toLowerCase()
      const content = collapse(attrs.get("content") ?? "")
      if (name === "description" && !page.description) page.description = content.slice(0, 500)
      if (name === "generator" && content && !page.generator) page.generator = content.slice(0, 200)
    }
    if (inHead) continue

    if (blockTags.has(tag)) append(" ")
    if (tag === "h1" || tag === "h2" || tag === "h3") {
      finishHeading()
      if (!closing && page.headings.length < 60) {
        heading = { level: tag === "h1" ? 1 : tag === "h2" ? 2 : 3, chunks: [] }
      }
    }
    if (tag === "a") {
      finishAnchor()
      if (!closing && page.links.length < 100) {
        const href = readAttributes(markup).get("href")?.trim()
        if (href) anchor = { href, chunks: [] }
      }
    }
  }

  append(decodeEntities(html.slice(cursor)))
  finishHeading()
  finishAnchor()
  page.text = collapse(visible.join("")).slice(0, 12_000)
  return page
}
