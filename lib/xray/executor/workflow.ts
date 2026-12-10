import { getStepMetadata } from "workflow"
import { start } from "workflow/api"
import { finishPipeline, runStage, type StageDecision } from "../pipeline"
import { xrayServices } from "../runtime"
import type { StageName } from "../schemas"
import type { RunExecutor } from "./index"

async function stage(runId: string, name: StageName) {
  "use step"
  return runStage(runId, name, getStepMetadata().stepId, xrayServices())
}
stage.maxRetries = 2

async function finish(runId: string, decision: StageDecision) {
  "use step"
  await finishPipeline(runId, decision, xrayServices())
}
finish.maxRetries = 2

export async function xrayWorkflow(runId: string) {
  "use workflow"
  let decision: StageDecision = "continue"
  try {
    for (const name of ["validate", "fetch_site", "business"] as const) {
      decision = await stage(runId, name)
      if (decision !== "continue") break
    }
    if (decision === "continue") {
      const parallel = await Promise.allSettled([
        stage(runId, "competitive"), stage(runId, "industry"), stage(runId, "technology"),
      ])
      for (const result of parallel) {
        if (result.status === "rejected") throw result.reason
        if (result.value !== "continue") decision = result.value
      }
    }
    if (decision === "continue") {
      for (const name of ["opportunities", "solutions", "quality", "compose"] as const) {
        decision = await stage(runId, name)
        if (decision !== "continue") break
      }
    }
  } catch {
    decision = "failed"
  }
  await finish(runId, decision)
}

export const workflowExecutor: RunExecutor = {
  async start(runId) {
    if (xrayServices().config.XRAY_STORE !== "supabase") throw new Error("Workflow execution requires durable Supabase storage.")
    await start(xrayWorkflow, [runId], { hook: { token: `xray:${runId}` } })
  },
}
