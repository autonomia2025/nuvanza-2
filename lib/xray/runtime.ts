import { parseConfig } from "./config"
import { makeLogger } from "./log"
import { OpenRouter } from "./openrouter"
import { MemoryStore } from "./store/memory"
import { SupabaseStore } from "./store/supabase"

function createServices() {
  const config = parseConfig()
  const store = config.XRAY_STORE === "supabase" ? new SupabaseStore(config) : new MemoryStore()
  return { config, store, llm: new OpenRouter(config), log: makeLogger(config) }
}

const shared = globalThis as typeof globalThis & { nuvanzaXray?: ReturnType<typeof createServices> }
export function xrayServices() {
  return shared.nuvanzaXray ??= createServices()
}
