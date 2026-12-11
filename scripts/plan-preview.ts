import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { planModel } from "../lib/xray/plan/model"
import { renderPlanPdf } from "../lib/xray/plan/render"
import { loadReviewFixture } from "../lib/xray/review-fixture"
import { ReportSchema } from "../lib/xray/schemas"

async function main() {
  const directory = "/tmp/claude-0/s/787320261499/scratchpad"
  const { report, domain, createdAt, completedAt } = loadReviewFixture()
  const options = { domain, slug: "demo", generatedAt: completedAt ?? createdAt }
  const long = structuredClone(report)
  const sentence = "Esta es una muestra de texto largo para comprobar los saltos de línea y página en la composición del documento. "
  long.business.name.text = "Compañía de Servicios Empresariales del Pacífico y Operaciones Regionales de América del Sur"
  long.business.market.text = sentence.repeat(5).trim()
  long.opportunities.forEach((item) => {
    item.title = `${item.title} ${sentence}`.slice(0, 160).trim()
    item.problem.text = sentence.repeat(5).trim()
    item.hypothesis.text = sentence.repeat(5).trim()
  })
  long.solutions.forEach((item) => {
    item.title = `${item.title} ${sentence}`.slice(0, 160).trim()
    item.flow = Array.from({ length: 5 }, (_, i) => ({ title: `Paso de revisión ${i + 1} ${"W".repeat(40)}`, description: sentence.repeat(7).trim() }))
    item.integrations = Array.from({ length: 4 }, (_, i) => ({ name: `Integración de muestra ${i + 1}`, purpose: sentence.repeat(3).trim() }))
  })
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, "plan-demo.pdf"), await renderPlanPdf(planModel(report, options)))
  await writeFile(join(directory, "plan-largo.pdf"), await renderPlanPdf(planModel(ReportSchema.parse(long), options)))
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
