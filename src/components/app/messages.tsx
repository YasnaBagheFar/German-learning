import { useEffect } from "react"
import { toast, Toaster } from "@/components/ui/toast"
import { whenReady } from "@/lib/notify.ts"

/** Loaded with the first message, because most visits never show one. */
export default function Messages() {
  useEffect(() => {
    // The next tick: the list on the screen starts listening after this effect.
    const timer = setTimeout(() =>
      whenReady((title) => toast.add({ title, type: "success" }))
    )
    return () => clearTimeout(timer)
  }, [])
  return <Toaster />
}
