import { useSyncExternalStore } from "react"

// Short messages such as "Card saved". components/app/messages.tsx shows them.

const waiting: string[] = []
let show: ((title: string) => void) | undefined
let used = false
const listeners = new Set<() => void>()

export function notify(title: string) {
  if (show) return show(title)
  waiting.push(title)
  used = true
  for (const listener of listeners) listener()
}

export function whenReady(fn: (title: string) => void) {
  show = fn
  waiting.splice(0).forEach(fn)
}

/** true after the first message */
export const useMessages = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => used
  )
