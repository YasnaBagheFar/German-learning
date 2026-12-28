import { useEffect, useSyncExternalStore } from "react"
import { useLocation } from "react-router"
import { Volume2Icon, VolumeXIcon, XIcon } from "lucide-react"
import { Spinner } from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n/en.ts"
import {
  playDeviceVoice,
  playRecording,
  type Failure,
  type Result,
} from "@/lib/audio.ts"
import { cn } from "@/lib/utils.ts"

// Sound never fails silently: whatever goes wrong shows up in one notice.

type Sound = { busy: string | null; failure: Failure | null }
let sound: Sound = { busy: null, failure: null }
const listeners = new Set<() => void>()
const set = (next: Sound) => {
  sound = next
  for (const listener of listeners) listener()
}
const useSound = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => sound
  )

/** Plays a German text. `own` is for texts a learner wrote, without a recording. */
export async function say(text: string, own = false): Promise<Result> {
  set({ busy: text, failure: null })
  const result = await (own ? playDeviceVoice(text) : playRecording(text))
  if (sound.busy === text)
    set({ busy: null, failure: result.ok ? null : result.reason })
  return result
}

export function SpeakButton(p: {
  text: string
  own?: boolean
  className?: string
}) {
  const { busy } = useSound()
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        "rounded-full text-current hover:bg-current/10 hover:text-current dark:hover:bg-current/10 [&_svg:not([class*='size-'])]:size-5",
        p.className
      )}
      aria-label={t.study.listen(p.text)}
      onClick={() => void say(p.text, p.own)}
    >
      {busy === p.text ? <Spinner /> : <Volume2Icon aria-hidden="true" />}
    </Button>
  )
}

export function SoundNotice() {
  const { failure } = useSound()
  const { pathname } = useLocation()
  // The notice belongs to the page where it came up.
  useEffect(() => set({ busy: null, failure: null }), [pathname])
  useEffect(() => {
    if (!failure) return
    const close = (event: KeyboardEvent) =>
      event.key === "Escape" && set({ busy: null, failure: null })
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [failure])
  return (
    <div
      role="alert"
      className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg px-4 md:bottom-4"
    >
      {failure && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive bg-popover py-2 pr-1 pl-4 text-popover-foreground shadow-lg">
          <VolumeXIcon
            className="mt-2 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <p className="flex-1 py-1.5">{t.sound.failed[failure]}</p>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.sound.close}
            onClick={() => set({ busy: null, failure: null })}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  )
}
