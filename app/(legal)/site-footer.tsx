import { COMPANY } from "../../lib/company"
import styles from "./legal.module.css"

export function SiteFooter() {
  return (
    <footer className={`foot ${styles.footer}`} data-theme="light">
      <div className="wrap foot__row">
        <p className="foot__slogan">Inteligencia que impulsa <em>tu potencial.</em></p>
        <a className="foot__cta" href="/#contacto">Hablemos de tu proyecto <span aria-hidden="true">↗</span></a>
      </div>
      <nav className="wrap foot__nav" aria-label="Pie de página">
        <div>
          <h2>Soluciones</h2>
          <ul>
            <li><a href="/#construimos">Qué construimos</a></li>
            <li><a href="/#metodo">Método</a></li>
            <li><a href="/#mindset">Mindset</a></li>
          </ul>
        </div>
        <div>
          <h2>Nuvanza X-Ray</h2>
          <ul>
            <li><a href="/xray">Iniciar un X-Ray</a></li>
            <li><a href="/#preguntas">Preguntas frecuentes</a></li>
          </ul>
        </div>
        <div>
          <h2>Legal</h2>
          <ul>
            <li><a href="/privacidad">Política de privacidad</a></li>
            <li><a href="/terminos">Términos y condiciones</a></li>
          </ul>
        </div>
        <div>
          <h2>Contacto</h2>
          <ul>
            <li><a href="/#contacto">Hablemos</a></li>
            {COMPANY.contactEmail && <li><a href={`mailto:${COMPANY.contactEmail}`}>{COMPANY.contactEmail}</a></li>}
            {/* contacto: LinkedIn / WhatsApp cuando estén confirmados */}
          </ul>
        </div>
      </nav>
      <a className="wrap foot__logo" href="/" aria-label="Volver al inicio">
        <img src="/assets/logo.png" alt="" width="1319" height="279" loading="lazy" />
      </a>
      <div className="wrap foot__legal">
        <span>© 2026 {COMPANY.brand}</span>
        <span>Inteligencia artificial aplicada e ingeniería tecnológica</span>
        {/* razón social · RUT */}
      </div>
    </footer>
  )
}
