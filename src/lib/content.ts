import { startTransition, useEffect, useState } from "react"
import type { Card, Level, Topic } from "@shared/content.ts"

// One file per level, loaded when a page needs it.
const cardFiles = {
  a1: () => import("@content/cards/a1.json"),
  a2: () => import("@content/cards/a2.json"),
  b1: () => import("@content/cards/b1.json"),
}
const topicFiles = {
  a1: () => import("@content/grammar/a1.json"),
  a2: () => import("@content/grammar/a2.json"),
  b1: () => import("@content/grammar/b1.json"),
}

export const loadCards = async (level: Level) =>
  (await cardFiles[level]()).default.cards.map(
    (c) => ({ ...c, level }) as Card & { level: Level }
  )
export const loadTopics = async (level: Level) =>
  (await topicFiles[level]()).default.topics as Topic[]

export type Loaded<T> = { data?: T; failed?: boolean; retry: () => void }

/** Loads something for a key and starts again when the key changes. */
export function useLoaded<K extends string, T>(
  key: K,
  load: (key: K) => Promise<T>
): Loaded<T> {
  const [result, setResult] = useState<{ key: K; data?: T; failed?: boolean }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    load(key).then(
      (data) =>
        startTransition(() => {
          if (current) setResult({ key, data })
        }),
      () => current && setResult({ key, failed: true })
    )
    return () => {
      current = false
    }
  }, [key, load, attempt])
  const retry = () => {
    setResult(undefined)
    setAttempt((n) => n + 1)
  }
  return result?.key === key ? { ...result, retry } : { retry }
}
