import type { Metadata } from "next"
import { COMPANY, companyPrivacyEmail } from "../../../lib/company"
import { CompanyFact, LegalDocument, Pending, ReportAccess } from "../legal-document"

export const metadata: Metadata = {
  title: `Política de privacidad | ${COMPANY.brand}`,
  description: "Conoce qué datos trata Nuvanza al usar el sitio y Nuvanza X-Ray, para qué los usa y cómo ejercer tus derechos.",
  alternates: { canonical: "/privacidad" },
  robots: { index: true, follow: true },
}

export default function PrivacyPage() {
  const privacyEmail = companyPrivacyEmail()

  return (
    <LegalDocument title="Política de privacidad" sections={[
      {
        id: "responsable",
        title: "Responsable",
        content: <>
          <p>Esta política explica cómo tratamos los datos personales en el sitio de {COMPANY.brand} y en Nuvanza X-Ray.</p>
          <dl>
            <dt>Razón social</dt>
            <dd><CompanyFact value={COMPANY.legalName} label="razón social" /></dd>
            <dt>RUT</dt>
            <dd><CompanyFact value={COMPANY.rut} label="RUT" /></dd>
            <dt>Domicilio legal</dt>
            <dd><CompanyFact value={COMPANY.address} label="domicilio legal" /></dd>
            <dt>Correo de privacidad</dt>
            <dd><CompanyFact value={privacyEmail} label="correo de privacidad o de contacto" email /></dd>
          </dl>
          <p>El tratamiento se rige por la legislación chilena sobre protección de datos personales, en particular la Ley N° 19.628 y, desde su entrada en vigencia, la Ley N° 21.719.</p>
        </>,
      },
      {
        id: "datos",
        title: "Qué datos tratamos",
        content: <>
          <h3>Formulario de contacto de la portada</h3>
          <p>En el formulario «Conversemos sobre tu proyecto» pedimos tu nombre, empresa, correo y mensaje. Guardamos estos datos en nuestra base de datos y los enviamos por correo al equipo. Los usamos solo para responder tu solicitud. Un campo oculto antispam y límites diarios por conexión protegen el formulario.</p>

          <h3>Nuvanza X-Ray</h3>
          <p>Tratamos la URL que ingresas, el contenido público de ese sitio y la información de fuentes públicas de internet sobre la empresa. X-Ray investiga empresas y excluye la investigación de personas.</p>
          <p>Responder las preguntas del informe es opcional. Si escribes correos electrónicos, números de teléfono en formato celular chileno o internacional, o RUT en tus respuestas, los ocultamos automáticamente antes de guardar las respuestas y antes de enviarlas a la IA. Evita incluir datos personales en esas respuestas.</p>
          <p>Solo guardamos tus datos de contacto si los ingresas y marcas la casilla de consentimiento. Pedimos tu correo y, de forma opcional, tu nombre, cargo y empresa.</p>
          <p>Registramos eventos de uso cuando abres o compartes el informe, abres una demostración o solicitas contacto o una reunión. Vinculamos esos eventos a la investigación. Solo podemos asociarlos a tu identidad si dejaste tus datos de contacto.</p>

          <h3>Datos técnicos</h3>
          <p>Transformamos la dirección IP de tu conexión en un código que se calcula con una clave secreta (hash unidireccional). Lo usamos para aplicar límites de uso y prevenir abusos. No guardamos la dirección IP. El proveedor de alojamiento conserva registros técnicos estándar.</p>

          <h3>Cookies</h3>
          <p>El sitio no instala cookies ni usa herramientas de analítica, publicidad o seguimiento. Si esto cambia, actualizaremos esta política antes de incorporar esos cambios.</p>
        </>,
      },
      {
        id: "finalidades",
        title: "Para qué usamos los datos",
        content: <ul>
          <li>Responder tus solicitudes.</li>
          <li>Generar el informe que pediste.</li>
          <li>Contactarte sobre la investigación solo si lo autorizas.</li>
          <li>Enviarte el informe por correo solo si lo solicitas.</li>
          <li>Mantener la seguridad, prevenir abusos y controlar los costos del servicio.</li>
          <li>Mejorar el servicio a partir de datos agregados.</li>
        </ul>,
      },
      {
        id: "informes",
        title: "Informes y enlaces",
        content: <ReportAccess />,
      },
      {
        id: "proveedores",
        title: "Con quién compartimos los datos",
        content: <>
          <p>Usamos estos proveedores como encargados del tratamiento. Sus servidores están fuera de Chile, lo que implica una transferencia internacional de los datos que reciben: Vercel, Supabase y OpenRouter operan en Estados Unidos, y Resend envía nuestros correos desde Brasil.</p>
          <ul>
            <li><strong>Vercel Inc.</strong> aloja el sitio.</li>
            <li><strong>Supabase Inc.</strong> aloja la base de datos.</li>
            <li><strong>Resend, Inc.</strong> envía los avisos por correo al equipo.</li>
            <li><strong>OpenRouter Inc.</strong> y los proveedores de modelos de IA a los que deriva las solicitudes procesan el contenido público del sitio investigado y de las fuentes públicas.</li>
          </ul>
          <p>Los datos de los formularios de contacto nunca se envían a los proveedores de IA. Los datos de contacto que escribas en las respuestas se ocultan antes de enviarlas.</p>
          <p>No vendemos ni arrendamos datos personales.</p>
        </>,
      },
      {
        id: "conservacion",
        title: "Cuánto tiempo conservamos los datos",
        content: <ul>
          <li><strong>Datos de la investigación</strong> · <Pending>Plazo por confirmar (12 meses)</Pending>.</li>
          <li><strong>Datos de contacto</strong> · <Pending>Plazo por confirmar (hasta 24 meses desde el último contacto o hasta que solicites su eliminación)</Pending>.</li>
          <li><strong>Registros de límites de uso</strong> · <Pending>Plazo por confirmar (48 horas)</Pending>.</li>
        </ul>,
      },
      {
        id: "derechos",
        title: "Tus derechos",
        content: <>
          <p>Puedes ejercer tus derechos de acceso, rectificación, cancelación o supresión y oposición. La Ley N° 21.719 también reconoce los derechos de portabilidad y bloqueo.</p>
          <p>Para ejercerlos, escribe a <CompanyFact value={privacyEmail} label="correo de privacidad o de contacto" email />. Identifícate y describe tu solicitud. Te responderemos dentro de los plazos legales.</p>
          <p>Puedes reclamar ante la autoridad competente según corresponda, incluidos los tribunales y la Agencia de Protección de Datos Personales una vez que esté en funcionamiento.</p>
        </>,
      },
      {
        id: "seguridad",
        title: "Seguridad",
        content: <>
          <p>Usamos HTTPS para cifrar la transmisión de datos y restringimos el acceso a la información. Solo el servidor accede a la base de datos. Las claves y otras credenciales se guardan en variables de entorno seguras.</p>
          <p>Estas medidas reducen los riesgos. La seguridad absoluta no se puede garantizar.</p>
        </>,
      },
      {
        id: "menores",
        title: "Menores de edad",
        content: <p>Nuestros servicios están dirigidos a empresas. No están destinados a menores de 18 años.</p>,
      },
      {
        id: "cambios",
        title: "Cambios a esta política",
        content: <p>Si cambia la forma en que tratamos los datos, actualizaremos esta política y la fecha que aparece al comienzo.</p>,
      },
    ]} />
  )
}
