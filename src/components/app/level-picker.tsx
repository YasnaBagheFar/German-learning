import { useId } from "react"
import { t } from "@/i18n/en.ts"
import { change, getStore, useStore } from "@/lib/store.ts"
import { isLevel, LEVELS, type Level } from "@shared/content.ts"

/** One choice out of a few, always all in view. */
export function Segments<T extends string>(p: {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={p.label}
      className="flex w-full gap-1 rounded-xl bg-secondary p-1 md:w-fit"
    >
      {p.options.map((o) => (
        <label
          key={o.value}
          className="relative flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 font-medium whitespace-nowrap has-checked:bg-card has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring md:px-6 dark:has-checked:bg-muted-foreground/40"
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={o.value === p.value}
            onChange={() => p.onChange(o.value)}
            className="absolute inset-0 cursor-pointer appearance-none outline-none"
          />
          {o.label}
        </label>
      ))}
    </div>
  )
}

export const LevelPicker = (p: {
  value: Level
  onChange: (level: Level) => void
}) => (
  <Segments
    label={t.common.level}
    options={LEVELS.map((value) => ({ value, label: t.levels[value] }))}
    {...p}
  />
)

/** The level the learner used last, on every page. */
export function useLevel(): [Level, (level: Level) => void] {
  const { state } = useStore()
  const saved = state.prefs.level?.value
  return [isLevel(saved) ? saved : "a1", setLevel]
}

export function setLevel(level: Level) {
  if (getStore().state.prefs.level?.value !== level)
    change({ type: "pref", id: "level", value: level, at: Date.now() })
}

/** Where "Continue" on the home page leads. */
export function rememberPlace(path: string) {
  if (getStore().state.prefs.last?.value !== path)
    change({ type: "pref", id: "last", value: path, at: Date.now() })
}
