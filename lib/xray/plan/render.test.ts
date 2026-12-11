import { expect, it } from "vitest"
import { loadReviewFixture } from "../review-fixture"
import { ReportSchema } from "../schemas"
import { planEmail } from "./delivery"
import { planModel } from "./model"
import { renderPlanPdf } from "./render"

const { report, domain, createdAt } = loadReviewFixture()
const options = { domain, generatedAt: createdAt, slug: "demo" }

it("genera el mismo PDF A4 con el mismo modelo y fecha del fixture", async () => {
  const model = planModel(report, options)
  const pdf = await renderPlanPdf(model)
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
  expect(pdf.length).toBeGreaterThan(20_000)
  expect(pdf.toString("latin1")).toContain("/Lang (es)")
  expect(pdf.toString("latin1")).toContain("/MediaBox [0 0 595.280029 841.890015]")
  expect((await renderPlanPdf(model)).equals(pdf)).toBe(true)
}, 15_000)

it("genera un PDF válido sin oportunidades, soluciones ni competidores", async () => {
  const horizons = Object.fromEntries(Object.entries(report.roadmap).map(([key, horizon]) => [key, { ...horizon, opportunityIds: [] }]))
  const empty = ReportSchema.parse({ ...report, opportunities: [], solutions: [], competitors: [], roadmap: horizons,
    business: { ...report.business, questions: [] }, validationQuestions: [],
    capabilityMatrix: { rows: Object.fromEntries(Object.entries(report.capabilityMatrix.rows)
      .map(([key, row]) => [key, { ...row, competitors: {} }])) },
  })
  const pdf = await renderPlanPdf(planModel(empty, options))
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
  expect(pdf.length).toBeGreaterThan(20_000)
})

it("conserva la voz del correo, describe el adjunto real y escapa el HTML", () => {
  const model = planModel(report, options)
  expect(planEmail(model).text).toMatch(/^Hola:\n\n/u)
  const message = planEmail(model, 'Ana & <equipo>')
  expect(message.subject).toBe(`Tu informe Nuvanza X-Ray y tu plan de 30 días · ${model.company}`)
  expect(message.text).toContain("En este correo encontrarás:")
  expect(message.text).toContain("PDF adjunto")
  expect(message.text).toContain(model.reportUrl)
  expect(message.text).toContain("https://www.nuvanza.cl/#contacto")
  expect(message.text).toContain("los primeros 30 días de mantenimiento bonificados después de una implementación pagada, según las condiciones de tu proyecto.")
  expect(message.text).toContain("Recibes este correo porque pediste tu informe en nuvanza.cl.")
  expect(message.html).toContain("Ana &amp; &lt;equipo&gt;")
  expect(message.html).not.toContain("Ana & <equipo>")
})
