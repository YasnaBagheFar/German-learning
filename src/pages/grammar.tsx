import { Link } from "react-router"
import { CheckIcon, ChevronRightIcon } from "lucide-react"
import { PageTitle } from "@/components/app/layout.tsx"
import { LevelPicker, useLevel } from "@/components/app/level-picker.tsx"
import { Loading, LoadFailed } from "@/components/app/states.tsx"
import { t } from "@/i18n/en.ts"
import { loadTopics, useLoaded } from "@/lib/content.ts"
import { useStore } from "@/lib/store.ts"

export default function GrammarPage() {
  const [level, setLevel] = useLevel()
  const { state } = useStore()
  const { data: topics, failed, retry } = useLoaded(level, loadTopics)
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageTitle>{t.grammar.title}</PageTitle>
      <LevelPicker value={level} onChange={setLevel} />
      {failed ? (
        <LoadFailed retry={retry} />
      ) : !topics ? (
        <Loading />
      ) : (
        <>
          <p className="pl-1 text-muted-foreground">
            {t.grammar.progress(
              topics.filter((x) => state.reads[x.id]?.read).length,
              topics.length
            )}
          </p>
          <ul className="divide-y rounded-2xl border bg-card">
            {topics.map((topic) => {
              const right = topic.exercises.filter(
                (e) => state.exercises[e.id]?.correct
              ).length
              const started = topic.exercises.some((e) => state.exercises[e.id])
              return (
                <li key={topic.id}>
                  <Link
                    to={`/grammar/${topic.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="flex-1">
                      <span className="block text-lg leading-snug font-medium">
                        {topic.title}
                      </span>
                      <span className="block text-muted-foreground" lang="de">
                        {topic.titleDe}
                      </span>
                      {started && (
                        <span className="block text-sm text-muted-foreground">
                          {t.grammar.exercises(right, topic.exercises.length)}
                        </span>
                      )}
                    </span>
                    {state.reads[topic.id]?.read && (
                      <CheckIcon
                        className="size-5 text-good"
                        aria-label={t.grammar.read}
                      />
                    )}
                    <ChevronRightIcon
                      className="size-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
