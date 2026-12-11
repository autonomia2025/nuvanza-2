import type { Archetype } from "../schemas"

export const indicatorNames = [
  "Tiempo promedio de respuesta",
  "Horas administrativas por operación",
  "Oportunidades comerciales gestionadas",
  "Número de errores",
  "Capacidad mensual de procesamiento",
  "Tiempo necesario para generar reportes",
  "Costos asociados al proceso",
] as const

const [response, hours, sales, errors, capacity, reports, costs] = indicatorNames

export const archetypeCopy = {
  commercial_management: {
    examples: [
      "Un registro que reúne las solicitudes y ayuda a ordenar su seguimiento comercial.",
      "Un flujo que avisa al equipo cuando una cotización necesita respuesta.",
    ],
    indicators: [sales, response, hours],
  },
  document_management: {
    examples: [
      "Un flujo que clasifica documentos entrantes y deriva las excepciones a revisión.",
      "Un buscador interno que ayuda al equipo a localizar procedimientos y documentos.",
    ],
    indicators: [hours, errors, capacity],
  },
  operations_logistics: {
    examples: [
      "Un tablero que permite revisar el estado de los pedidos y sus pendientes.",
      "Un flujo que señala inconsistencias entre una orden y su recepción.",
    ],
    indicators: [capacity, errors, costs, hours],
  },
  business_intelligence: {
    examples: [
      "Un tablero que reúne las cifras operativas que el equipo revisa cada semana.",
      "Un reporte que destaca variaciones para que el equipo pueda examinarlas.",
    ],
    indicators: [reports, errors, hours],
  },
  ai_agents: {
    examples: [
      "Un agente que responde consultas frecuentes y deriva a una persona cuando hace falta.",
      "Un asistente que prepara un borrador a partir de procedimientos internos para su revisión.",
    ],
    indicators: [response, hours, errors],
  },
  automation: {
    examples: [
      "Un flujo que prepara una solicitud para revisión y asigna la tarea al responsable.",
      "Una automatización que comprueba campos obligatorios antes de registrar una operación.",
    ],
    indicators: [hours, errors, capacity, costs],
  },
} satisfies Record<Archetype, { examples: string[]; indicators: (typeof indicatorNames)[number][] }>
