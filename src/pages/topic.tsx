import { LinkButton } from "@/components/app/link-button.tsx"
import { useRef, useState, type ReactNode } from "react"
import { useParams } from "react-router"
import { ArrowRightIcon, CheckIcon, ChevronLeftIcon, XIcon } from "lucide-react"
import { ExerciseInput } from "@/components/app/exercise.tsx"
import { PageTitle } from "@/components/app/layout.tsx"
import { SpeakButton } from "@/components/app/sound.tsx"
import { Loading, LoadFailed } from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { t } from "@/i18n/en.ts"
import { loadTopics, useLoaded } from "@/lib/content.ts"
import { change, useStore } from "@/lib/store.ts"
import { cn } from "@/lib/utils.ts"
import NotFoundPage from "@/pages/not-found.tsx"
import {
  canSpeak,
  isLevel,
  type Exercise,
  type Level,
  type Pair,
  type Topic,
} from "@shared/content.ts"
import { isComplete, isRight, rightAnswer } from "@shared/exercise.ts"

const loadNone = async () => [] as Topic[]

export default function TopicPage() {
  const { id = "" } = useParams()
  const level = id.split("-")[0]
  const { data, failed, retry } = useLoaded(
    level as Level,
    isLevel(level) ? loadTopics : loadNone
  )
  if (failed) return <LoadFailed retry={retry} />
  if (!data) return <Loading />
  const index = data.findIndex((x) => x.id === id)
  if (index < 0) return <NotFoundPage />
  return <TopicView topic={data[index]} next={data[index + 1]} />
}

const Section = (p: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-3 text-xl font-bold">{p.title}</h2>
    {p.children}
  </section>
)

const Pairs = ({ pairs }: { pairs: Pair[] }) => (
  <ul className="divide-y rounded-2xl border bg-card">
    {pairs.map((x) => (
      <li key={x.de} className="flex items-center gap-2 py-2 pr-2 pl-4">
        <div className="flex-1">
          <p className="text-lg leading-snug font-medium" lang="de">
            {x.de}
          </p>
          <p className="text-muted-foreground">{x.en}</p>
        </div>
        {canSpeak(x.de) && <SpeakButton text={x.de} />}
      </li>
    ))}
  </ul>
)

function TopicView({ topic, next }: { topic: Topic; next?: Topic }) {
  const { state } = useStore()
  const read = !!state.reads[topic.id]?.read
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-8">
      <header>
        <LinkButton variant="ghost" className="-ml-3" to="/grammar">
          <ChevronLeftIcon aria-hidden="true" />
          {t.grammar.allTopics}
        </LinkButton>
        <PageTitle>{topic.title}</PageTitle>
        <p className="text-lg text-muted-foreground" lang="de">
          {topic.titleDe}
        </p>
        <div className="mt-4 flex max-w-prose flex-col gap-3 text-lg leading-relaxed">
          {topic.text.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
      </header>

      {topic.tables.map((table) => (
        <Section key={table.caption} title={table.caption}>
          <div className="rounded-2xl border bg-card px-3 py-1">
            <Table className="text-sm sm:text-base">
              <TableHeader>
                <TableRow>
                  {table.head.map((x, i) => (
                    <TableHead
                      key={i}
                      className="px-1 font-bold whitespace-normal sm:px-2"
                    >
                      {x}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row, r) => (
                  <TableRow key={r}>
                    {row.map((x, i) => (
                      <TableCell
                        key={i}
                        className={cn(
                          "px-1 whitespace-normal sm:px-2",
                          i === 0 && "text-muted-foreground"
                        )}
                      >
                        {x}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>
      ))}

      <Section title={t.grammar.examples}>
        <Pairs pairs={topic.examples} />
      </Section>

      <Section title={t.grammar.mistakes}>
        <ul className="flex flex-col gap-4">
          {topic.mistakes.map((m) => (
            <li key={m.wrong}>
              <p className="flex gap-2 text-lg" lang="de">
                <XIcon
                  className="mt-1 size-5 shrink-0 text-destructive"
                  aria-label={t.grammar.wrong}
                />
                <s className="decoration-destructive/70">{m.wrong}</s>
              </p>
              <p className="flex gap-2 text-lg font-medium" lang="de">
                <CheckIcon
                  className="mt-1 size-5 shrink-0 text-good"
                  aria-label={t.grammar.right}
                />
                {m.right}
              </p>
              <p className="pl-7 text-muted-foreground">{m.why}</p>
            </li>
          ))}
        </ul>
      </Section>

      {topic.phrases.length > 0 && (
        <Section title={t.grammar.phrases}>
          <Pairs pairs={topic.phrases} />
        </Section>
      )}

      <Button
        size="lg"
        variant={read ? "outline" : "default"}
        className="w-full sm:w-fit"
        onClick={() =>
          change({ type: "read", id: topic.id, read: !read, at: Date.now() })
        }
      >
        <CheckIcon aria-hidden="true" />
        {read ? t.grammar.markUnread : t.grammar.markRead}
      </Button>

      <Section title={t.grammar.practise}>
        <Practice exercises={topic.exercises} />
      </Section>

      {next && (
        <LinkButton
          variant="outline"
          size="lg"
          className="h-auto min-h-14 w-full justify-between py-2 text-left whitespace-normal"
          to={`/grammar/${next.id}`}
        >
          <span>
            <span className="block text-sm font-normal text-muted-foreground">
              {t.grammar.nextTopic}
            </span>
            {next.title}
          </span>
          <ArrowRightIcon aria-hidden="true" />
        </LinkButton>
      )}
    </article>
  )
}

function Practice({ exercises }: { exercises: Exercise[] }) {
  const [index, setIndex] = useState(0)
  const [round, setRound] = useState(0)
  const [value, setValue] = useState("")
  const [checked, setChecked] = useState(false)
  const [right, setRight] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  const exercise = exercises[index]

  if (!exercise)
    return (
      <div className="rounded-2xl border bg-card p-5">
        <p className="text-2xl font-bold" role="status">
          {t.exercise.result(right, exercises.length)}
        </p>
        <Button
          className="mt-4"
          onClick={() => {
            setIndex(0)
            setRight(0)
            setRound(round + 1)
          }}
        >
          {t.exercise.again}
        </Button>
      </div>
    )

  const ok = isRight(exercise, value)
  return (
    <form
      className="rounded-2xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (checked) {
          setIndex(index + 1)
          setValue("")
          setChecked(false)
          return
        }
        if (!isComplete(exercise, value)) return
        change({
          type: "exercise",
          id: exercise.id,
          correct: ok,
          at: Date.now(),
        })
        setChecked(true)
        if (ok) setRight(right + 1)
        button.current?.focus()
      }}
    >
      <p className="mb-3 text-sm text-muted-foreground">
        {t.exercise.number(index + 1, exercises.length)}
      </p>
      <ExerciseInput
        key={`${round}-${exercise.id}`}
        exercise={exercise}
        value={value}
        onChange={setValue}
        locked={checked}
      />
      <div role="status">
        {checked && (
          <div className="mt-5 border-t pt-4 text-lg">
            <p
              className={
                ok
                  ? "flex items-center gap-2 font-bold text-good"
                  : "flex items-center gap-2 font-bold text-destructive"
              }
            >
              {ok ? (
                <CheckIcon aria-hidden="true" />
              ) : (
                <XIcon aria-hidden="true" />
              )}
              {ok ? t.exercise.correct : t.exercise.notCorrect}
            </p>
            {!ok && (
              <p>
                {t.exercise.answer}{" "}
                <strong lang="de">{rightAnswer(exercise)}</strong>
              </p>
            )}
            <p className="mt-1 text-base">{exercise.why}</p>
          </div>
        )}
      </div>
      <Button
        ref={button}
        type="submit"
        size="lg"
        className="mt-5 w-full sm:w-fit"
        disabled={!checked && !isComplete(exercise, value)}
      >
        {!checked
          ? t.exercise.check
          : index + 1 < exercises.length
            ? t.exercise.next
            : t.exercise.finish}
      </Button>
    </form>
  )
}
