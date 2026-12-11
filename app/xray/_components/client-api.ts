import type { BusinessProfile, RunStatus, Source, StageName, StageStatus, TechSignal, ValidationQuestion } from "../../../lib/xray/schemas"
import type { LiveFindings } from "../../../lib/xray/live-findings"
import type { reportCounts } from "../../../lib/xray/presentation"

export type Progress = {
  status: RunStatus
  domain: string
  createdAt: string
  completedAt?: string
  sourceCount: number
  unlocked: boolean
  answersReceived: boolean
  failure?: string
  stages: { name: StageName; status: StageStatus; durationMs?: number; reason?: "budget" }[]
  firstFindings: { business: BusinessProfile | null; technology: TechSignal[]; sources: Source[] } | null
  live?: LiveFindings
  liveSources?: Source[]
  counts?: ReturnType<typeof reportCounts>
  questions: ValidationQuestion[]
}

export const stageLabels: Record<StageName, string> = {
  validate: "Validando la dirección", fetch_site: "Leyendo tu sitio", business: "Analizando tu negocio",
  competitive: "Investigando competidores", industry: "Tendencias de tu industria", technology: "Tecnología observada",
  opportunities: "Detectando oportunidades", solutions: "Diseñando soluciones",
  quality: "Verificando evidencia", compose: "Componiendo el informe",
}

const errors: Record<string, string> = {
  invalid_input: "Revisa los campos e inténtalo de nuevo.",
  invalid_url: "Ingresa la dirección de un sitio web público, por ejemplo tuempresa.cl.",
  website_unavailable: "No pudimos acceder al sitio. Comprueba que la dirección sea correcta y que el sitio esté disponible.",
  robots_blocked: "El archivo robots.txt del sitio bloquea el acceso a nuestro lector.",
  rate_limited: "Alcanzaste el límite de solicitudes. Vuelve a intentarlo más tarde.",
  verification_failed: "Completa la verificación y vuelve a intentarlo.",
  not_found: "El enlace es incorrecto o la investigación ya venció.",
  invalid_answers: "Las respuestas ya no coinciden con las preguntas disponibles.",
  invalid_email: "Ingresa un correo profesional válido.",
  report_locked: "Desbloquea el informe antes de solicitar contacto.",
  budget_unavailable: "Alcanzamos la capacidad de hoy.",
  failed: "No pudimos completar la investigación. Puedes volver a intentarlo.",
  unavailable: "El servicio está temporalmente ocupado. Intenta de nuevo en unos momentos.",
  connection: "No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.",
}

export class RequestError extends Error {
  constructor(readonly code: string) { super(errors[code] ?? errors.unavailable) }
}

export async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).catch(() => { throw new RequestError("connection") })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new RequestError(data?.error ?? "unavailable")
  }
  return response.json()
}

export function errorMessage(error: unknown) {
  return error instanceof RequestError ? error.message : errors.unavailable
}

export function event(slug: string, type: "report_opened" | "demo_opened" | "booking_clicked" | "shared") {
  if (slug === "demo") return
  void fetch("/api/xray/events", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug, type }), keepalive: true,
  }).catch(() => {})
}
