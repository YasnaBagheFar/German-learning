import { useSyncExternalStore } from "react"

export type Theme = "system" | "light" | "dark"
const KEY = "study-set-theme" // public/theme.js reads it too
const system = matchMedia("(prefers-color-scheme: dark)")
const listeners = new Set<() => void>()

let theme: Theme = "system"
try {
  const saved = localStorage.getItem(KEY)
  if (saved === "light" || saved === "dark") theme = saved
} catch {
  // Storage is blocked: follow the device.
}

const apply = () =>
  document.documentElement.classList.toggle(
    "dark",
    theme === "dark" || (theme === "system" && system.matches)
  )
system.addEventListener("change", apply)

export function setTheme(next: Theme) {
  theme = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // It then lasts until the app is closed.
  }
  apply()
  for (const listener of listeners) listener()
}

export const useTheme = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => theme
  )
