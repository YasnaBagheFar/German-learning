import { startTransition, StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App.tsx"
import { start } from "./lib/store.ts"
import "./index.css"

// A new version was published while this one was open, so an old file is gone.
window.addEventListener("vite:preloadError", (event) => {
  const last = Number(sessionStorage.getItem("reloaded") ?? 0)
  if (!navigator.onLine || Date.now() - last < 60_000) return
  event.preventDefault()
  sessionStorage.setItem("reloaded", String(Date.now()))
  location.reload()
})

if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {})
  })

void start()

// As a transition, React works in small steps and slow phones stay responsive.
const root = createRoot(document.getElementById("root")!)
startTransition(() =>
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  )
)
