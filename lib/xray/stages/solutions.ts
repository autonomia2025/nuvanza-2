import { z } from "zod"
import { PrototypeConfigSchema, RoadmapSchema, SolutionConceptSchema, SolutionDesignSchema, safeText,
  type BusinessProfile, type Opportunity, type TechSignal } from "../schemas"
import { prototypeFallback } from "../prototype-templates"
import { callStage, sourceContext, untrusted, type StageContext } from "./context"
import { topOpportunities } from "./opportunities"

const plan = z.strictObject({
  solutions: z.array(SolutionConceptSchema).length(3),
  roadmap: RoadmapSchema,
})
const prototype = z.strictObject({
  ...PrototypeConfigSchema.shape,
  terminology: z.array(z.strictObject({ key: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/), label: safeText(60) })).max(24),
})
const envelope = plan.extend({ prototype })
const genericIntegrations = [
  "CRM", "ERP", "Gestor documental", "Sistema de inventario", "Sistema de reservas", "Portal de clientes",
  "Correo electrónico", "Pasarela de pago", "Sistema de tickets", "Canal de mensajería", "Base de datos", "Calendario",
  "Plataforma de comercio electrónico", "Sistema de análisis", "Directorio de usuarios", "Sistema de formularios",
]
const lower = (value: string) => value.toLocaleLowerCase("es")

export function fallbackSolutions(company: BusinessProfile, opportunities: Opportunity[]) {
  const top = topOpportunities(opportunities)
  const opportunityIds = top.map(({ id }) => id)
  return SolutionDesignSchema.parse({
    solutions: top.map(({ id, title, problem, archetypes }, index) => ({
      id: `sol-${index + 1}`, title, opportunityIds: [id], archetype: archetypes[0], integrations: [],
      flow: [
        { title: "Validar el punto de partida", description: `Contrastar con el equipo responsable: ${problem.text.slice(0, 1_850)}` },
        { title: "Probar un caso controlado", description: "Usar datos simulados y acordar qué resultado aceptará la persona responsable." },
        { title: "Revisar el resultado", description: "Comparar el caso con el proceso vigente y decidir si corresponde extender la prueba." },
      ],
    })),
    roadmap: {
      shortTerm: { objective: "Validar el problema prioritario", actions: [`Revisar con el equipo: ${top[0].title}`], opportunityIds: [top[0].id] },
      mediumTerm: { objective: "Probar el flujo prioritario", actions: [`Preparar una prueba acotada de ${top[0].title}.`], opportunityIds },
      longTerm: { objective: "Decidir la ampliación", actions: ["Medir el piloto con el equipo y dimensionar las conexiones requeridas."], opportunityIds },
    },
    prototype: prototypeFallback(company, top),
  })
}

export async function solutions(company: BusinessProfile, opportunities: Opportunity[], technology: TechSignal[], context: StageContext) {
  const top = topOpportunities(opportunities)
  const topIds = new Set(top.map(({ id }) => id))
  const integrationNames = new Set([...genericIntegrations, ...technology.map(({ name }) => name)].map(lower))
  const planForTop = plan.superRefine(({ solutions, roadmap }, ctx) => {
    const ids = solutions.flatMap(({ opportunityIds }) => opportunityIds)
    const invalidMapping = solutions.some((item) => item.opportunityIds.length !== 1 ||
      !top.find(({ id }) => id === item.opportunityIds[0])?.archetypes.includes(item.archetype))
    if (invalidMapping || new Set(ids).size !== 3 || ids.some((id) => !topIds.has(id)) ||
      new Set(solutions.map(({ id }) => id)).size !== 3) {
      ctx.addIssue({ code: "custom", path: ["solutions"], message: "Map exactly one distinct solution to each selected opportunity." })
    }
    if (Object.values(roadmap).some(({ opportunityIds }) => opportunityIds.some((id) => !topIds.has(id)))) {
      ctx.addIssue({ code: "custom", path: ["roadmap"], message: "Reference selected opportunity IDs." })
    }
  })
  const wire = envelope.superRefine((value, ctx) => {
    const validatedPlan = planForTop.safeParse({ solutions: value.solutions, roadmap: value.roadmap })
    if (!validatedPlan.success) validatedPlan.error.issues.forEach((issue) => ctx.addIssue({ code: "custom", path: issue.path, message: issue.message }))
    const parsed = PrototypeConfigSchema.safeParse({
      ...value.prototype, terminology: Object.fromEntries(value.prototype.terminology.map(({ key, label }) => [key, label])),
    })
    if (!parsed.success || parsed.data.opportunityIds.some((id) => !topIds.has(id)) ||
        new Set(value.prototype.terminology.map(({ key }) => key)).size !== value.prototype.terminology.length) {
      ctx.addIssue({ code: "custom", path: ["prototype"], message: "Use valid modules, references and opportunity IDs." })
    }
  })
  const { output } = await callStage(context, "solutions", wire,
    `Design exactly one solution per selected opportunity, as pairs of one matching opportunity ID and one of its archetypes. Give each solution specific flow steps and plausible integrations, and a roadmap in three horizons. Use only observed vendor names or these generic integration names: ${genericIntegrations.join(", ")}. Use the supplied company terminology for a prototype, with simulated:true for sample records, no URLs or HTML, and valid module references. Identify which selected opportunity each scenario addresses in that scenario's opportunityIds. The terminology field is an array of key/label pairs.
${untrusted("draft", { name: company.name, offerings: company.offerings.slice(0, 4), top, technology })}
${sourceContext(context.sources, 240)}`,
    (raw) => {
      if (!raw || typeof raw !== "object" || !("solutions" in raw) || !("roadmap" in raw)) return undefined
      const parsed = planForTop.safeParse({ solutions: raw.solutions, roadmap: raw.roadmap })
      if (!parsed.success) return undefined
      const fallback = prototypeFallback(company, top)
      return { ...parsed.data, prototype: { ...fallback,
        terminology: Object.entries(fallback.terminology).map(([key, label]) => ({ key, label })) } }
    })
  return SolutionDesignSchema.parse({
    ...output,
    solutions: output.solutions.map((item) => ({ ...item,
      integrations: item.integrations.filter(({ name }) => integrationNames.has(lower(name))) })),
    prototype: { ...output.prototype, terminology: Object.fromEntries(output.prototype.terminology.map(({ key, label }) => [key, label])) },
  })
}
