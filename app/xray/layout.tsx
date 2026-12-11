import type { ReactNode } from "react"
import styles from "./xray.module.css"

export default function XrayLayout({ children }: { children: ReactNode }) {
  return <div className={styles.root}>{children}</div>
}
