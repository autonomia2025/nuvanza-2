import { after } from "next/server"
import { runPipeline } from "../pipeline"
import { xrayServices } from "../runtime"
import type { RunExecutor } from "./index"

export const inlineExecutor: RunExecutor = {
  async start(runId) {
    after(async () => {
      const services = xrayServices()
      try {
        await runPipeline(runId, services)
      } catch (error) {
        services.log("inline execution", error)
      }
    })
  },
}
