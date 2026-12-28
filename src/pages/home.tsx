import { LinkButton } from "@/components/app/link-button.tsx"
import { useEffect } from "react"
import { Link } from "react-router"
import { ArrowRightIcon } from "lucide-react"
import { useLevel, setLevel } from "@/components/app/level-picker.tsx"
import { t } from "@/i18n/en.ts"
import { useStore } from "@/lib/store.ts"
import { cn } from "@/lib/utils.ts"
import { CARDS_PER_LEVEL, isLevel, LEVELS } from "@shared/content.ts"

const FAN = [
  {
    word: "das Glück",
    tone: "das",
    turn: "-rotate-12 -translate-x-23 translate-y-3 md:-translate-x-28",
  },
  { word: "die Reise", tone: "die", turn: "-translate-y-1" },
  {
    word: "der Anfang",
    tone: "der",
    turn: "rotate-12 translate-x-23 translate-y-5 md:translate-x-28",
  },
]

export function HomePage() {
  const { state } = useStore()
  const [level] = useLevel()
  useEffect(() => {
    document.title = t.name
  }, [])

  const midnight = new Date().setHours(0, 0, 0, 0)
  const today = (map: Record<string, { at: number }>) =>
    Object.values(map).filter((x) => x.at >= midnight).length
  const cards = today(state.marks)
  const exercises = today(state.exercises)
  const known = Object.entries(state.marks).filter(([, m]) => m.known)
  const last = state.prefs.last?.value
  const place = last && placeName(last)

  return (
    <div className="flex flex-col gap-8 pb-4">
      <section className="grid items-center gap-2 md:grid-cols-[3fr_2fr] md:gap-8 md:py-6">
        <div
          className="relative order-first flex h-44 items-center justify-center md:order-last md:h-72"
          aria-hidden="true"
        >
          {FAN.map((c) => (
            <div
              key={c.word}
              lang="de"
              data-tone={c.tone}
              className={cn(
                "tone absolute flex h-32 w-26 flex-col items-center justify-center rounded-2xl border border-foreground/10 px-2 text-center text-xl leading-tight font-bold shadow-md md:h-44 md:w-34 md:text-2xl",
                c.turn
              )}
            >
              {c.word.split(" ").map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
          ))}
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-5xl">
            {t.home.title}
          </h1>
          <p className="mt-3 max-w-prose text-lg text-muted-foreground">
            {t.home.intro}
          </p>
          {place && (
            <LinkButton size="lg" className="mt-5 max-w-full" to={last}>
              <span className="truncate">
                {t.home.continue}: {place}
              </span>
              <ArrowRightIcon aria-hidden="true" />
            </LinkButton>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">{t.home.levelTitle}</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-3">
          {LEVELS.map((l) => {
            const n = known.filter(([id]) => id.startsWith(`${l}-`)).length
            return (
              <li key={l}>
                <Link
                  to={`/study?deck=${l}`}
                  onClick={() => setLevel(l)}
                  className={cn(
                    "flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring md:flex-col md:items-start md:p-6",
                    place && l === level && "border-foreground/40"
                  )}
                >
                  <span className="text-4xl font-bold tracking-tight">
                    {t.levels[l]}
                  </span>
                  <span className="w-full flex-1">
                    <span className="block font-medium">{t.levelNames[l]}</span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-secondary">
                      <span
                        className="block h-full rounded-full bg-primary"
                        style={{ width: `${(n / CARDS_PER_LEVEL) * 100}%` }}
                      />
                    </span>
                    <span className="mt-1.5 block text-sm text-muted-foreground">
                      {t.home.known(n, CARDS_PER_LEVEL)}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold">{t.home.today}</h2>
        <p className="mt-1 text-lg">
          {cards || exercises
            ? [
                cards && t.home.todayCards(cards),
                exercises && t.home.todayExercises(exercises),
              ]
                .filter(Boolean)
                .join(", ")
            : t.home.nothingYet}
        </p>
      </section>
    </div>
  )
}

/** A name for the last place, or nothing if the address is not one of ours. */
function placeName(path: string): string | undefined {
  const url = new URL(path, "https://app.invalid")
  if (url.host !== "app.invalid" || url.pathname !== "/study") return
  const deck = url.searchParams.get("deck")
  const topic = url.searchParams.get("topic")
  const name = isLevel(deck) ? t.levels[deck] : deck === "own" && t.study.own
  return name ? [name, topic].filter(Boolean).join(", ") : undefined
}
