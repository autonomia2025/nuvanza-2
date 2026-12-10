import { PrototypeConfigSchema, safeText, type Archetype, type BusinessProfile, type Opportunity, type PrototypeModule } from "./schemas"

const templates: Record<Archetype, PrototypeModule> = {
  commercial_management: { id: "pipeline", type: "pipeline", title: "Solicitudes",
    columns: ["Recibida", "En revisión", "Respondida"], deals: [] },
  document_management: { id: "bandeja", type: "doc_inbox", title: "Recepción de documentos",
    documents: [{ name: "Solicitud de prueba", documentType: "Formulario", status: "review", simulated: true }] },
  operations_logistics: { id: "operaciones", type: "ops_board", title: "Seguimiento operativo",
    tasks: [{ title: "Revisar solicitud de prueba", assignee: "Equipo de ejemplo", status: "queued", simulated: true }] },
  business_intelligence: { id: "indicadores", type: "kpi_dashboard", title: "Indicadores",
    metrics: [{ label: "Solicitudes abiertas", value: 3, unit: "casos", simulated: true }] },
  ai_agents: { id: "asistente", type: "agent_chat", title: "Asistente de solicitudes",
    messages: [{ role: "user", text: "¿En qué estado está mi solicitud de prueba?", simulated: true }] },
  automation: { id: "flujo", type: "automation_flow", title: "Flujo de solicitudes",
    steps: [{ title: "Solicitud recibida", description: "Registrar una solicitud de ejemplo para su revisión.", kind: "trigger", simulated: true }] },
}

function term(text: string | undefined, fallback: string) {
  const value = text?.replace(/\s+/g, " ").slice(0, 60).trim()
  return safeText(60).safeParse(value).data ?? fallback
}

export function prototypeFallback(company: BusinessProfile, opportunities: Opportunity[]) {
  const archetypes = [...new Set(opportunities.map((item) => item.archetypes[0]))].slice(0, 3)
  const name = term(company.name.kind === "unknown" ? undefined : company.name.text, "Empresa analizada")
  const offering = term(company.offerings[0]?.text, "Solicitud de servicio")
  const modules = archetypes.map((archetype) => templates[archetype])
  for (const [index, template] of modules.entries()) {
    if (template.type === "pipeline") {
      modules[index] = { ...template, deals: [{ title: offering, company: name, column: template.columns[0], amount: 0, simulated: true }] }
    }
  }
  return PrototypeConfigSchema.parse({
    schemaVersion: 1, company: { name, accent: "signal" }, archetypes,
    nav: modules.map(({ title, id }) => ({ label: title, moduleId: id })),
    terminology: { servicio: offering },
    modules,
    scenarios: modules.map(({ title, id }, index) => ({
      id: `ejemplo-${index + 1}`, title, steps: [{ moduleId: id, instruction: `Revisa el caso simulado de ${offering} para ${name}.` }],
    })),
    opportunityIds: opportunities.map(({ id }) => id),
  })
}
