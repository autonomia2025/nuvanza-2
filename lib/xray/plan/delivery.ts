import { COMPANY } from "../../company"
import { sendEmail, type EmailSettings } from "../../email"
import { founderCopy, paragraphs } from "./founder"
import { planBookingUrl, planFilename, type PlanModel } from "./model"

function escapeHtml(text: string) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
  return text.replace(/[&<>"']/gu, (character) => entities[character])
}

export function planEmail(model: PlanModel, name?: string) {
  const reportLabel = "Ver mi informe X-Ray completo"
  const bookingLabel = "Agendar mi sesión estratégica"
  const bookingUrl = planBookingUrl(model)
  const reason = "Recibes este correo porque pediste tu informe en nuvanza.cl."
  const blocks = paragraphs(founderCopy().email).map((part) => {
    if (part === "Hola, [Nombre]:") return name ? `Hola, ${name}:` : "Hola:"
    if (part === "En los documentos adjuntos encontrarás:") return "En este correo encontrarás:"
    if (part.startsWith("Además, si decides implementar")) {
      return "Además, si decides implementar una solución con Nuvanza, podrás acceder a Nuvanza First 30: los primeros 30 días de mantenimiento bonificados después de una implementación pagada, según las condiciones de tu proyecto."
    }
    if (part === `[${bookingLabel}]`) return { label: bookingLabel, url: bookingUrl }
    if (part.startsWith("* Tu investigación empresarial personalizada.")) return [
      ...part.split("\n").map((line) => line.startsWith("* Un plan de acción")
        ? line.replace("para comenzar tu transformación tecnológica.", "para comenzar tu transformación tecnológica (PDF adjunto).")
        : line),
      { label: reportLabel, url: model.reportUrl },
    ]
    return part
  }).flat()
  const text = [...blocks.map((part) => typeof part === "string" ? part : `${part.label}: ${part.url}`), reason].join("\n\n")
    .replace(/(\* .+)\n\n(?=\* )/gu, "$1\n")
  const content = blocks.map((part) => {
    if (typeof part !== "string") {
      return `<p style="margin:0 0 16px"><a style="color:#a4340d;font-weight:bold" href="${escapeHtml(part.url)}">${escapeHtml(part.label)}</a></p>`
    }
    if (part.startsWith("* ")) return `<p style="margin:0 0 6px;padding-left:12px">• ${escapeHtml(part.slice(2))}</p>`
    return `<p style="margin:0 0 16px">${escapeHtml(part).replaceAll("\n", "<br>")}</p>`
  }).join("")
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f7f5f0;color:#171717;font:16px/1.55 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fffdf9;border-top:4px solid #ff5926;text-align:left">
<tr><td style="padding:26px 26px 15px"><img src="https://www.nuvanza.cl/assets/logo.png" width="132" alt="Nuvanza" style="display:block;height:auto"></td></tr>
<tr><td style="padding:12px 26px">${content}</td></tr>
<tr><td style="padding:14px 26px 22px;border-top:1px solid #d8d6d0;color:#544e46;font-size:13px">${escapeHtml(reason)}</td></tr>
</table></td></tr></table></body></html>`
  return { subject: `Tu informe Nuvanza X-Ray y tu plan de 30 días · ${model.company}`, text, html }
}

export async function sendPlanEmail(settings: EmailSettings, model: PlanModel, lead: { email: string; name?: string }) {
  const { renderPlanPdf } = await import("./render")
  const pdf = await renderPlanPdf(model)
  await sendEmail(settings, {
    ...planEmail(model, lead.name), to: lead.email, replyTo: COMPANY.contactEmail ?? undefined,
    attachments: [{ filename: planFilename(model.company), content: pdf.toString("base64") }],
  })
}
