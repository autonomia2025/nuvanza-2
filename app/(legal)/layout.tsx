import type { ReactNode } from "react"
import { COMPANY } from "../../lib/company"
import { SiteFooter } from "./site-footer"
import styles from "./legal.module.css"

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.site}>
      <header className={styles.masthead}>
        <div className={styles.wrap}>
          <a href="/">
            <img src="/assets/logo.png" alt={COMPANY.brand} width="1319" height="279" />
          </a>
          <a className={styles.back} href="/">Volver al inicio</a>
        </div>
      </header>
      {children}
      <SiteFooter />
    </div>
  )
}
