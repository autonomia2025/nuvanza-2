export interface RunExecutor {
  start(runId: string): Promise<void>
}
