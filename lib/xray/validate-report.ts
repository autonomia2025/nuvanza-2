import { ClaimSchema, ReportSchema, type Claim, type QualityReview, type Report, type TechSignal, type ValidationQuestion } from "./schemas"
import { citationKey, publicSources } from "./sources"
import { capabilityMatrix } from "./stages/capabilities"
import type { Answer, StoredSource } from "./store"

const internalMetric = /\b(?:ventas?|emplead[oa]s?|trabajadores?|colaboradores?|personal|dotaci[oó]n|costos?|gastos?|facturaci[oó]n|ingresos?|m[aá]rgenes?|utilidades?|sueldos?|n[oó]mina|revenue|employees?|staff|costs?)\b/i
const numbers = /(?:\d+(?:[.,]\d+)*(?:\s?(?:%|millones?|mil|[mk])\b|%)?|\b(?:cien(?:to)?|doscientos|trescientos|quinientos|mil(?:lones?)?|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|veinte|treinta)\b)/giu
const numberUnit = /\d|\b(?:cien(?:to)?|doscientos|trescientos|quinientos|mil(?:lones?)?)\b|\b(?:un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|veinte|treinta)\s+(?:emplead|trabajador|colaborador|mill[oó]n|sucursal|mil)/iu
const normalize = (text: string) => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase("es")
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export function isInternalFigureSupported(text: string, excerpts: string[]) {
  if (!internalMetric.test(text) || !numberUnit.test(text)) return true
  const figures = [...normalize(text).matchAll(numbers)].map(([number]) => number).filter((number) =>
    /\d/.test(number) || new RegExp(`\\b${escaped(number)}\\s+(?:emplead|trabajador|colaborador|mill[oó]n|mil)`, "iu").test(text))
  if (!figures.length) return true
  return excerpts.some((excerpt) => {
    const source = normalize(excerpt)
    return figures.every((figure) => {
      const literal = new RegExp(`(?<![\\p{L}\\d.,])${escaped(figure)}(?![\\p{L}\\d]|[.,]\\d)`, "gu")
      return [...source.matchAll(literal)].some((match) =>
        internalMetric.test(source.slice(Math.max(0, match.index - 70), match.index + figure.length + 70)))
    })
  })
}

function urlKey(url: string) {
  try { return citationKey(url) } catch { return undefined }
}

function claimLike(value: unknown): value is Claim {
  return Boolean(value && typeof value === "object" && "kind" in value && "text" in value && "sourceIds" in value)
}

export function claimPaths(value: unknown, path = ""): { path: string; claim: Claim }[] {
  if (claimLike(value)) return [{ path, claim: value }]
  if (!value || typeof value !== "object") return []
  return Object.entries(value).flatMap(([key, child]) => claimPaths(child, path ? `${path}.${key}` : key))
}

type ReportDraft = Omit<Report, "executiveSummary" | "sources" | "stageNotes">
const downgrade = { observed: ["ai_hypothesis", "unknown"], documented_trend: ["ai_hypothesis", "unknown"],
  user_provided: ["ai_hypothesis", "unknown"], ai_hypothesis: ["ai_hypothesis", "unknown"], unknown: ["unknown"] }

export function validateDraft<T extends ReportDraft | Omit<ReportDraft, "solutions" | "roadmap">>(
  draft: T, sources: StoredSource[], technology: TechSignal[], answers: Answer[], review?: QualityReview,
): T {
  const registry = new Map(sources.map((source) => [source.id, source]))
  const urls = new Map(sources.map(({ url }) => [urlKey(url), url]))
  const exactUrls = new Set(sources.map(({ url }) => url))
  const citedCompetitorUrls = new Set(sources.filter(({ origin }) => origin === "web_search").map(({ url }) => url))
  const corrections = new Map(review?.corrections.map((item) => [item.claimPath, item.replacement]))
  const unknowns: string[] = []

  function scrubText(text: string) {
    return text.replace(/https?:\/\/[^\s<>«»"']+/gi, (url) => {
      const core = url.replace(/[),.;]+$/u, "")
      return (exactUrls.has(core) ? core : urls.get(urlKey(core)) ?? "[enlace sin fuente]") + url.slice(core.length)
    })
  }

  function visit(value: unknown, path = ""): unknown {
    if (claimLike(value)) {
      let claim = cleanClaim(value)
      const replacement = corrections.get(path)
      // Technical and capability evidence is computed from signatures in the crawl.
      if (replacement && !path.startsWith("capabilityMatrix.") && !path.includes(".capabilities.") &&
          downgrade[claim.kind].includes(replacement.kind) &&
          !(path.endsWith(".hypothesis") && replacement.kind !== "ai_hypothesis")) {
        claim = cleanClaim({ ...claim, kind: replacement.kind, rationale: replacement.rationale ?? claim.rationale,
          sourceIds: claim.sourceIds.filter((id) => replacement.sourceIds.includes(id)) })
      }
      if (claim.kind === "unknown") unknowns.push(claim.text)
      return claim
    }
    if (Array.isArray(value)) return value.map((child, index) => visit(child, path ? `${path}.${index}` : String(index)))
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [
      key, key === "sourceIds" && Array.isArray(child) ? child.filter((id) => typeof id === "string" && registry.has(id))
        : visit(child, path ? `${path}.${key}` : key),
    ]))
    return typeof value === "string" ? scrubText(value) : value
  }

  function cleanClaim(claim: Claim): Claim {
    const sourceIds = [...new Set(claim.sourceIds.filter((id) => registry.has(id)))]
    const validSources = sourceIds.map((id) => registry.get(id)!)
    const text = scrubText(claim.text)
    const unsupported = (claim.kind === "observed" && (!validSources.length ||
      !isInternalFigureSupported(text, validSources.map(({ excerpt }) => excerpt ?? "")))) ||
      (claim.kind === "documented_trend" && !validSources.some(({ origin }) => origin !== "site_fetch")) ||
      (claim.kind === "user_provided" && !answers.some(({ text: answer }) => normalize(answer).includes(normalize(text))))
    const rationale = unsupported ? "La evidencia disponible no permite confirmar esta afirmación." :
      claim.rationale ? scrubText(claim.rationale) : undefined
    return ClaimSchema.parse({ text, sourceIds, kind: unsupported ? "ai_hypothesis" : claim.kind, rationale })
  }

  const result = visit(draft) as T
  result.competitors = result.competitors.filter(({ url }) => citedCompetitorUrls.has(url))
  result.industry = result.industry.filter(({ claim }) => claim.kind === "documented_trend")
  result.technology = technology.filter((signal) => signal.sourceIds.some((id) => registry.get(id)?.url === signal.url))
  const company = Object.fromEntries(Object.entries(result.capabilityMatrix.rows).map(([key, item]) => [key, item.company]))
  for (const assessment of [...Object.values(company), ...result.competitors.flatMap(({ capabilities }) => Object.values(capabilities))]) {
    if (assessment.status === "observed" && !assessment.evidence.some(({ kind }) => kind === "observed")) {
      assessment.status = "unknown"
    }
  }
  result.capabilityMatrix = capabilityMatrix(company, result.competitors)
  const questions = [...result.validationQuestions, ...(review?.questions ?? []).map((question) => visit(question) as ValidationQuestion),
    ...unknowns.map((text, index) => ({
      id: `validar-hallazgo-${index + 1}`,
      question: asQuestion(text.slice(0, 350)),
    }))]
  const usedIds = new Set<string>()
  const usedText = new Set<string>()
  result.validationQuestions = questions.filter((question) => {
    const text = normalize(question.question)
    if (usedIds.has(question.id) || usedText.has(text)) return false
    usedIds.add(question.id)
    usedText.add(text)
    return true
  }).slice(0, 12)
  return result
}

/** Unknown claims are often already phrased as questions; never wrap a question inside another one. */
export function asQuestion(text: string) {
  const trimmed = text.trim().replace(/[.\s]+$/, "")
  if (/^¿/.test(trimmed) || /\?$/.test(trimmed)) return trimmed.startsWith("¿") ? trimmed : `¿${trimmed}`
  return `Por confirmar con el equipo: ${trimmed}.`
}

export function validateReport(report: Omit<Report, "sources">, sources: StoredSource[], technology: TechSignal[], answers: Answer[]) {
  const cleaned = validateDraft({ ...report, executiveSummary: report.executiveSummary }, sources, technology, answers)
  return ReportSchema.parse({ ...cleaned, sources: publicSources(sources) })
}
