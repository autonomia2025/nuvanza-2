"use client"

import { useEffect, useState } from "react"
import type { Scene } from "../../../lib/xray/presentation"
import type { Progress } from "./client-api"
import { ProgressDeck, type CloseOffer } from "./progress"

export function Replay({ frames, initialScene, step, offer }: {
  frames: Progress[]; initialScene?: Scene; step?: number; offer?: CloseOffer
}) {
  const [frame, setFrame] = useState(step ?? 0)
  useEffect(() => {
    if (step !== undefined || frame >= frames.length - 1) return
    const timer = window.setTimeout(() => setFrame(frame + 1), 2500)
    return () => window.clearTimeout(timer)
  }, [frame, frames.length, step])
  return <ProgressDeck slug="demo" progress={frames[frame]} initialScene={initialScene} offer={offer}
    fixture snapshotAt={step === undefined ? undefined : Date.parse(frames[frame].createdAt) + step * 2500} />
}
