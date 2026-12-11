import type { Metadata } from "next"
import { COMPANY } from "../../../lib/company"
import { CompanyFact, LegalDocument, ReportAccess } from "../legal-document"

export const metadata: Metadata = {
  title: `Términos y condiciones | ${COMPANY.brand}`,
  description: "Revisa las condiciones de uso del sitio de Nuvanza y de Nuvanza X-Ray, incluidos los informes y sus límites.",
  alternates: { canonical: "/terminos" },
  robots: { index: true, follow: true },
}

export default function TermsPage() {
  return (
    <LegalDocument title="Términos y condiciones de uso" sections={[
      {
        id: "aceptacion",
        title: "Quiénes somos y aceptación",
        content: <>
          <p>El sitio de {COMPANY.brand} y Nuvanza X-Ray son operados por <CompanyFact value={COMPANY.legalName} label="razón social" />.</p>
          <p>Al usar el sitio o Nuvanza X-Ray, aceptas estos términos y condiciones de uso.</p>
        </>,
      },
      {
        id: "nuvanza-x-ray",
        title: "Nuvanza X-Ray",
        content: <>
          <p>Nuvanza X-Ray es un servicio gratuito de investigación empresarial. Usa inteligencia artificial para analizar automáticamente el contenido de sitios web y otras fuentes públicas.</p>
          <p>La disponibilidad depende de límites diarios por visitante y de la capacidad total del servicio. Podemos cambiar o suspender el servicio.</p>
        </>,
      },
      {
        id: "uso-permitido",
        title: "Uso permitido",
        content: <>
          <p>Usa Nuvanza X-Ray solo para investigar sitios web de empresas. Las siguientes conductas están prohibidas.</p>
          <ul>
            <li>Investigar a personas naturales o acosar a otras personas.</li>
            <li>Ingresar datos personales de terceros.</li>
            <li>Automatizar solicitudes o eludir los límites de uso.</li>
            <li>Atacar o sobrecargar el servicio.</li>
            <li>Usar los resultados para engañar a otras personas.</li>
          </ul>
        </>,
      },
      {
        id: "resultados",
        title: "Naturaleza de los resultados",
        content: <>
          <p>La IA genera los resultados, que pueden contener errores u omisiones. Son orientativos y no constituyen asesoría legal, financiera, contable ni técnica. Valida las oportunidades con el equipo de la empresa antes de tomar decisiones.</p>
          <p>Las demostraciones son conceptuales y usan datos ficticios. Un informe no constituye una propuesta comercial ni un compromiso de construir una solución. El alcance, los plazos y el precio se definen únicamente en una propuesta escrita.</p>
        </>,
      },
      {
        id: "informes",
        title: "Informes y enlaces",
        content: <ReportAccess />,
      },
      {
        id: "propiedad-intelectual",
        title: "Propiedad intelectual",
        content: <p>El sitio, la marca y el contenido propio pertenecen a Nuvanza. Puedes usar tu informe para fines internos. Las marcas de terceros pertenecen a sus titulares y las fuentes citadas, a sus autores.</p>,
      },
      {
        id: "sitios-de-terceros",
        title: "Enlaces a sitios de terceros",
        content: <p>El sitio y los informes pueden incluir enlaces a sitios de terceros. Si visitas esos sitios, se aplican sus propias condiciones y políticas de privacidad.</p>,
      },
      {
        id: "responsabilidad",
        title: "Limitación de responsabilidad",
        content: <p>En la medida en que lo permite la legislación chilena, el servicio se ofrece «tal cual», sin garantía de disponibilidad o exactitud. Dentro de esos mismos límites, Nuvanza no responde por decisiones que tomes basándote en los resultados ni por daños derivados de interrupciones del servicio.</p>,
      },
      {
        id: "proyectos",
        title: "Proyectos contratados",
        content: <p>Cada proyecto contratado se rige por su propia propuesta y contrato.</p>,
      },
      {
        id: "cambios",
        title: "Cambios a los términos",
        content: <p>Podemos actualizar estos términos. Publicaremos la versión vigente en esta página con su fecha de actualización.</p>,
      },
      {
        id: "ley-aplicable",
        title: "Ley aplicable",
        content: <p>Estos términos se rigen por la legislación chilena. Las controversias se someten a los tribunales ordinarios de justicia de <CompanyFact value={COMPANY.city} label="ciudad de los tribunales competentes" />, conforme a las reglas de competencia aplicables.</p>,
      },
      {
        id: "contacto",
        title: "Contacto",
        content: <p>Si tienes preguntas sobre estos términos, escribe a <CompanyFact value={COMPANY.contactEmail ?? COMPANY.privacyEmail} label="correo de privacidad o de contacto" email />.</p>,
      },
    ]} />
  )
}
