import type { ReactNode } from "react"
import { COMPANY } from "../../lib/company"
import styles from "./legal.module.css"

type LegalSection = {
  id: string
  title: string
  content: ReactNode
}

const updatedAt = new Intl.DateTimeFormat("es-CL", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(COMPANY.legalUpdatedAt))

export function LegalDocument({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <main className={styles.document}>
      <header className={styles.heading}>
        <h1>{title}</h1>
        <p>Última actualización: <time dateTime={COMPANY.legalUpdatedAt}>{updatedAt}</time></p>
      </header>
      <nav className={styles.contents} aria-labelledby="indice">
        <h2 id="indice">En esta página</h2>
        <ul>
          {sections.map(({ id, title }) => (
            <li key={id}><a href={`#${id}`}>{title}</a></li>
          ))}
        </ul>
      </nav>
      {sections.map(({ id, title, content }) => (
        <section className={styles.section} key={id}>
          <h2 id={id}>{title}</h2>
          {content}
        </section>
      ))}
    </main>
  )
}

export function Pending({ children }: { children: ReactNode }) {
  return <mark data-pending="">{children}</mark>
}

export function CompanyFact({ value, label, email = false }: {
  value: string | null
  label: string
  email?: boolean
}) {
  if (value === null) return <Pending>Pendiente: {label}</Pending>
  return email ? <a href={`mailto:${value}`}>{value}</a> : value
}

export function ReportAccess() {
  return (
    <>
      <p>El informe está disponible durante 14 días en un enlace no listado. Cualquier persona con el enlace puede verlo. Los informes están excluidos de los buscadores.</p>
      <p>Durante 14 días, una nueva investigación sobre el mismo dominio puede partir de los hallazgos públicos de la anterior: el perfil del negocio, la competencia, la industria y las señales tecnológicas. Nunca incluye los datos de contacto ni las respuestas de quien hizo la primera investigación; las oportunidades se generan de nuevo para cada persona.</p>
    </>
  )
}
