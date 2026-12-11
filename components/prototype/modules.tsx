import type { ReactNode } from "react"
import type { PrototypeModule } from "../../lib/xray/schemas"
import styles from "./prototype.module.css"

type Module<Type extends PrototypeModule["type"]> = Extract<PrototypeModule, { type: Type }>
const formatNumber = new Intl.NumberFormat("es-CL")
const documentStatus = { new: "Nuevo", review: "En revisión", processed: "Procesado" }
const taskStatus = { queued: "En cola", in_progress: "En curso", done: "Completado" }
const shipmentStatus = { pending: "Pendiente", in_transit: "En tránsito", delivered: "Entregado" }
const severityLabels = { info: "Información", warning: "Atención", critical: "Crítica" }
const stepKinds = { trigger: "Disparador", action: "Acción", decision: "Decisión" }

function Sim({ children }: { children: ReactNode }) {
  return <span className={styles.simValue}>{children}<small>simulado</small></span>
}

function Rows({ children, empty }: { children: ReactNode; empty: boolean }) {
  return empty ? <p className={styles.empty}>Sin registros de ejemplo.</p> : <ul className={styles.rows}>{children}</ul>
}

function Pipeline({ module }: { module: Module<"pipeline"> }) {
  return <div className={styles.pipeline}>
    {module.columns.map((column, index) => <section key={index} className={styles.column}>
      <h4>{column}</h4>
      <Rows empty={!module.deals.some((item) => item.column === column)}>
        {module.deals.filter((item) => item.column === column).map((deal, index) => <li key={index}>
          <strong><Sim>{deal.title}</Sim></strong>
          <Sim>{deal.company}</Sim>
          <Sim>Importe {formatNumber.format(deal.amount)}</Sim>
        </li>)}
      </Rows>
    </section>)}
  </div>
}

function Contacts({ module }: { module: Module<"contacts"> }) {
  return <Rows empty={!module.contacts.length}>
    {module.contacts.map((item, index) => <li key={index}><strong><Sim>{item.name}</Sim></strong><Sim>{item.company}</Sim><Sim>{item.role}</Sim></li>)}
  </Rows>
}

function DocInbox({ module }: { module: Module<"doc_inbox"> }) {
  return <Rows empty={!module.documents.length}>
    {module.documents.map((item, index) => <li key={index}><strong><Sim>{item.name}</Sim></strong><Sim>{item.documentType}</Sim><Sim>{documentStatus[item.status]}</Sim></li>)}
  </Rows>
}

function Extraction({ module }: { module: Module<"extraction"> }) {
  return module.fields.length ? <dl className={styles.fields}>
    {module.fields.map((item, index) => <div key={index}><dt>{item.label}</dt><dd><Sim>{item.value}</Sim></dd></div>)}
  </dl> : <p className={styles.empty}>Sin campos de ejemplo.</p>
}

function OpsBoard({ module }: { module: Module<"ops_board"> }) {
  const lanes = ["queued", "in_progress", "done"] as const
  return <div className={styles.pipeline}>{lanes.map((status) => {
    const tasks = module.tasks.filter((task) => task.status === status)
    return <section key={status} className={styles.column}>
      <h4>{taskStatus[status]}</h4>
      <Rows empty={!tasks.length}>{tasks.map((task, index) => <li key={index}>
        <strong><Sim>{task.title}</Sim></strong><Sim>{task.assignee}</Sim><Sim>{taskStatus[task.status]}</Sim>
      </li>)}</Rows>
    </section>
  })}</div>
}

function Tracking({ module }: { module: Module<"tracking"> }) {
  return <Rows empty={!module.shipments.length}>
    {module.shipments.map((item, index) => <li key={index}><strong><Sim>{item.reference}</Sim></strong><Sim>{item.location}</Sim><Sim>{shipmentStatus[item.status]}</Sim></li>)}
  </Rows>
}

function KpiDashboard({ module }: { module: Module<"kpi_dashboard"> }) {
  return module.metrics.length ? <ul className={styles.metrics}>
    {module.metrics.map((item, index) => <li key={index}>
      <h4>{item.label}</h4><Sim><strong>{formatNumber.format(item.value)}</strong> {item.unit}</Sim>
    </li>)}
  </ul> : <p className={styles.empty}>Sin indicadores de ejemplo.</p>
}

function Alerts({ module }: { module: Module<"alerts"> }) {
  return <Rows empty={!module.alerts.length}>
    {module.alerts.map((item, index) => <li key={index}><strong><Sim>{item.title}</Sim></strong><Sim>{item.message}</Sim><Sim>{severityLabels[item.severity]}</Sim></li>)}
  </Rows>
}

function AgentChat({ module, user, agent }: { module: Module<"agent_chat">; user: string; agent: string }) {
  return module.messages.length ? <ol className={styles.chat}>
    {module.messages.map((item, index) => <li key={index} data-speaker={item.role}>
      <h4>{item.role === "user" ? user : agent}</h4><p><Sim>{item.text}</Sim></p>
    </li>)}
  </ol> : <p className={styles.empty}>Sin mensajes de ejemplo.</p>
}

function AutomationFlow({ module }: { module: Module<"automation_flow"> }) {
  return <ol className={styles.flow}>
    {module.steps.map((item, index) => <li key={index}>
      <p><Sim>{stepKinds[item.kind]}</Sim></p><h4><Sim>{item.title}</Sim></h4><p><Sim>{item.description}</Sim></p>
    </li>)}
  </ol>
}

function IntegrationsMap({ module }: { module: Module<"integrations_map"> }) {
  return <Rows empty={!module.connections.length}>
    {module.connections.map((item, index) => <li key={index}>
      <strong><Sim>{item.from}</Sim> <span aria-hidden="true">→</span> <Sim>{item.to}</Sim></strong><Sim>{item.purpose}</Sim>
    </li>)}
  </Rows>
}

export function ModuleView({ module, terminology }: { module: PrototypeModule; terminology: Record<string, string> }) {
  switch (module.type) {
    case "pipeline": return <Pipeline module={module} />
    case "contacts": return <Contacts module={module} />
    case "doc_inbox": return <DocInbox module={module} />
    case "extraction": return <Extraction module={module} />
    case "ops_board": return <OpsBoard module={module} />
    case "tracking": return <Tracking module={module} />
    case "kpi_dashboard": return <KpiDashboard module={module} />
    case "alerts": return <Alerts module={module} />
    case "agent_chat": return <AgentChat module={module} user={terminology.user ?? "Usuario"} agent={terminology.agent ?? "Asistente"} />
    case "automation_flow": return <AutomationFlow module={module} />
    case "integrations_map": return <IntegrationsMap module={module} />
  }
}
