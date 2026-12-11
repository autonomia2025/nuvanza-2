import type { Claim, EpistemicKind, Source } from "../../../lib/xray/schemas"
import { SourceLink } from "../_components/shared"
import styles from "./lab.module.css"

const labels: Record<EpistemicKind, string> = {
  observed: "Observado",
  user_provided: "Aportado por el usuario",
  documented_trend: "Tendencia documentada",
  ai_hypothesis: "Hipótesis de IA",
  unknown: "Desconocido",
}

export function Evidence({ kind, sources, ids, numbers }: {
  kind: EpistemicKind; sources: Source[]; ids: string[]; numbers: Record<string, number>
}) {
  return <span className={styles.evidence}>
    <span className={styles.evidenceLabel} data-kind={kind}>{labels[kind]}</span>
    {sources.filter(({ id }) => ids.includes(id)).map((source) => <SourceLink key={source.id} source={source}>
      <span aria-hidden="true">[{numbers[source.id]}]</span><span className={styles.visuallyHidden}>{source.title}, fuente {numbers[source.id]}</span>
    </SourceLink>)}
  </span>
}

export function CitedClaim({ claim, sources, numbers }: { claim: Claim; sources: Source[]; numbers: Record<string, number> }) {
  return <div className={styles.claim}>
    <Evidence kind={claim.kind} sources={sources} ids={claim.sourceIds} numbers={numbers} />
    <p>{claim.text}</p>
    {claim.rationale && <p className={styles.rationale}>{claim.rationale}</p>}
  </div>
}

export function Arrow({ direction = "right" }: { direction?: "right" | "down" | "out" }) {
  const paths = { right: "M3 8h10m-4-4 4 4-4 4", down: "M8 3v10m-4-4 4 4 4-4", out: "M4 12l8-8m-6 0h6v6" }
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[direction]} /></svg>
}
