import { prototypeFallback } from "../../lib/xray/prototype-templates"
import { PrototypeConfigSchema, type BusinessProfile, type Opportunity, type PrototypeConfig } from "../../lib/xray/schemas"

export function resolvePrototype(input: unknown, company: BusinessProfile, opportunities: Opportunity[]): PrototypeConfig | undefined {
  const ids = new Set(opportunities.map(({ id }) => id))
  const parsed = PrototypeConfigSchema.safeParse(input)
  if (parsed.success && parsed.data.opportunityIds.every((id) => ids.has(id))) return parsed.data
  const usable = [...new Map(opportunities.filter(({ id }) => /^[a-z0-9][a-z0-9_-]{0,47}$/.test(id))
    .map((item) => [item.id, item])).values()]
  return usable.length ? prototypeFallback(company, usable) : undefined
}

export function scenarioOpportunityIds(config: PrototypeConfig, scenario: PrototypeConfig["scenarios"][number]) {
  return scenario.opportunityIds ?? config.opportunityIds
}
