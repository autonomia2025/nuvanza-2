import { readFileSync } from "node:fs"
import { join } from "node:path"

type Section = { title: string; body: string }

function sections(text: string, level: number): Section[] {
  const [intro, ...parts] = text.split(new RegExp(`^${"#".repeat(level)} (.+)$`, "mu"))
  const result = [{ title: "", body: intro.trim() }]
  for (let index = 0; index < parts.length; index += 2) {
    result.push({ title: parts[index], body: parts[index + 1].trim() })
  }
  return result
}

export function paragraphs(text: string) {
  return text.trim().split(/\n{2,}/u).filter(Boolean)
}

export const plainCopy = (text: string) => text.replace(/^\*\*?|\*\*?$/gu, "")

function readFounderCopy() {
  const source = readFileSync(join(process.cwd(), "docs/xray/plan-30-dias/contenido-fundador.md"), "utf8")
  const [, cover, manifesto, startingPoint, ...rest] = source.trim().split(/^---$/mu).map((part) => part.trim())
  const [roadmap, partnership, mindset, email] = rest.slice(4)
  return {
    cover: {
      title: sections(cover, 1)[1].title,
      subtitle: sections(cover, 2)[1].title,
      body: sections(cover, 2)[1].body,
    },
    manifesto: sections(manifesto, 2)[1],
    startingPoint: sections(startingPoint, 1)[1],
    weeks: rest.slice(0, 4).map((text) => {
      const { title: label, body } = sections(text, 1)[1]
      const { title, body: main } = sections(body, 2)[1]
      const [intro, ...days] = sections(main, 3)
      const result = days.pop()!
      const [outcome, question] = result.body.split("**Pregunta de la semana:**").map((part) => part.trim())
      const [range, ...opening] = paragraphs(intro.body)
      return { label, title, range: plainCopy(range), opening, days, result: { title: result.title, outcome }, question }
    }),
    roadmap: sections(roadmap, 1)[1],
    partnership: sections(sections(partnership, 1)[1].body, 2),
    partnershipTitle: sections(partnership, 1)[1].title,
    mindset: sections(mindset, 1)[1],
    email: sections(email, 1)[1].body,
  }
}

let copy: ReturnType<typeof readFounderCopy> | undefined
export function founderCopy() {
  return copy ??= readFounderCopy()
}
