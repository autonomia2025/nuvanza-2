import { PrototypeConfigSchema, safeText, type Archetype, type BusinessProfile, type Opportunity, type PrototypeModule } from "./schemas"

const simulated = true as const

const templates: Record<Archetype, (terms: { record: string }) => PrototypeModule[]> = {
  commercial_management: ({ record }) => [
    { id: "pipeline", type: "pipeline", title: "Gestión comercial", columns: ["Recibida", "En revisión", "Respondida"], deals: [
      { title: `${record} A`, company: "Cliente de ejemplo A", column: "Recibida", amount: 0, simulated },
      { title: `${record} B`, company: "Cliente de ejemplo B", column: "En revisión", amount: 0, simulated },
    ] },
    { id: "contacts", type: "contacts", title: "Contactos", contacts: [
      { name: "Contacto de ejemplo", company: "Cliente de ejemplo B", role: "Responsable comercial", simulated },
    ] },
  ],
  document_management: ({ record }) => [
    { id: "bandeja", type: "doc_inbox", title: "Recepción de documentos", documents: [
      { name: `${record} A`, documentType: "Registro de prueba", status: "review", simulated },
      { name: `${record} B`, documentType: "Registro de prueba", status: "processed", simulated },
    ] },
    { id: "extraction", type: "extraction", title: "Campos para revisión", fields: [
      { label: "Referencia", value: "REF-001", simulated },
      { label: "Responsable", value: "Equipo comercial de ejemplo", simulated },
      { label: "Estado de aprobación", value: "Pendiente de revisión", simulated },
    ] },
  ],
  operations_logistics: ({ record }) => [
    { id: "operaciones", type: "ops_board", title: "Seguimiento operativo", tasks: [
      { title: `Revisar ${record.toLowerCase()} A`, assignee: "Equipo de ejemplo", status: "queued", simulated },
      { title: `Preparar ${record.toLowerCase()} B`, assignee: "Operaciones de ejemplo", status: "in_progress", simulated },
    ] },
    { id: "tracking", type: "tracking", title: "Seguimiento", shipments: [
      { reference: "REF-001", location: "Centro de ejemplo", status: "in_transit", simulated },
    ] },
  ],
  business_intelligence: () => [
    { id: "indicadores", type: "kpi_dashboard", title: "Indicadores", metrics: [
      { label: "Casos abiertos", value: 3, unit: "casos", simulated },
      { label: "Casos resueltos", value: 8, unit: "casos", simulated },
    ] },
    { id: "alerts", type: "alerts", title: "Alertas", alerts: [
      { title: "Revisión pendiente", message: "Un caso de ejemplo superó el plazo de revisión.", severity: "warning", simulated },
    ] },
  ],
  ai_agents: ({ record }) => [
    { id: "asistente", type: "agent_chat", title: "Asistente", messages: [
      { role: "user", text: `¿En qué estado está mi ${record.toLowerCase()}?`, simulated },
      { role: "agent", text: "La solicitud de ejemplo está pendiente de revisión por el equipo.", simulated },
    ] },
  ],
  automation: ({ record }) => [
    { id: "flujo", type: "automation_flow", title: "Flujo automatizado", steps: [
      { title: `Recepción · ${record}`, description: "Registrar el caso de ejemplo.", kind: "trigger", simulated },
      { title: "Comprobar requisitos", description: "Determinar si están completos los datos necesarios para avanzar.", kind: "decision", simulated },
      { title: "Asignar revisión", description: "Enviar el caso de ejemplo a una persona responsable.", kind: "action", simulated },
    ] },
    { id: "integraciones", type: "integrations_map", title: "Conexiones propuestas", connections: [
      { from: "Formulario de ejemplo", to: "Bandeja de revisión", purpose: "Transferir los datos del caso simulado.", simulated },
    ] },
  ],
}

function term(text: string | undefined, fallback: string, max = 60) {
  const value = text?.replace(/\s+/g, " ").slice(0, max).trim()
  return safeText(max).safeParse(value).data ?? fallback
}

function recordName(title: string) {
  if (/cotizaci/i.test(title)) return "Cotización"
  if (/traspaso|oportunidad/i.test(title)) return "Oportunidad"
  if (/prueba|activación/i.test(title)) return "Prueba"
  return "Solicitud"
}

export function prototypeFallback(company: BusinessProfile, opportunities: Opportunity[]) {
  const name = term(company.name.kind === "unknown" ? undefined : company.name.text, "Empresa analizada")
  const offering = term(company.offerings[0]?.text, "Solicitud de servicio")
  const selected = opportunities.slice(0, 3)
  const archetypes = [...new Set(selected.map((item) => item.archetypes[0]))]
  const groups = new Map(archetypes.map((archetype) => {
    const opportunity = selected.find((item) => item.archetypes[0] === archetype)
    return [archetype, templates[archetype]({ record: recordName(opportunity?.title ?? "") })] as const
  }))
  const modules = [...groups.values()].flat()
  return PrototypeConfigSchema.parse({
    schemaVersion: 1, company: { name, accent: "signal" }, archetypes,
    nav: modules.map(({ title, id }) => ({ label: title, moduleId: id })),
    terminology: { servicio: offering },
    modules,
    scenarios: selected.map(({ id, title, archetypes }, index) => ({
      id: `ejemplo-${index + 1}`,
      title: term(title, groups.get(archetypes[0])![0].title),
      opportunityIds: [id],
      steps: groups.get(archetypes[0])!.map(({ title, id }) => ({
        moduleId: id, instruction: `Revisa el caso de ${recordName(selected[index].title).toLowerCase()} en «${title}» y verifica cómo continuaría el trabajo en ${name}.`,
      })),
    })),
    opportunityIds: selected.map(({ id }) => id),
  })
}
