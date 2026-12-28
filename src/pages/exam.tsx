import { useState } from "react"
import { CheckIcon, XIcon } from "lucide-react"
import { Confirm } from "@/components/app/confirm.tsx"
import { ExerciseInput } from "@/components/app/exercise.tsx"
import { PageTitle } from "@/components/app/layout.tsx"
import { LevelPicker, useLevel } from "@/components/app/level-picker.tsx"
import { LoadFailed, Spinner } from "@/components/app/states.tsx"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n/en.ts"
import { loadCards, loadTopics, useLoaded } from "@/lib/content.ts"
import { EXAM_LENGTH, makeExam } from "@/lib/exam.ts"
import { change, newId, useStore } from "@/lib/store.ts"
import type { Exercise, Level } from "@shared/content.ts"
import { isComplete, isRight, rightAnswer } from "@shared/exercise.ts"
import type { Attempt } from "@shared/state.ts"

type Exam = {
  level: Level
  questions: Exercise[]
  answers: string[]
  index: number
}

const loadBoth = async (level: Level) => {
  const [cards, topics] = await Promise.all([
    loadCards(level),
    loadTopics(level),
  ])
  return { cards, topics }
}

// The running exam survives a look at another page or a reload.
const KEY = "study-set-exam"
function readExam(): Exam | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null")
  } catch {
    return null
  }
}

export default function ExamPage() {
  const [exam, setExamState] = useState(readExam)
  const [result, setResult] = useState<Attempt | null>(null)
  const setExam = (next: Exam | null) => {
    setExamState(next)
    try {
      if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
      else sessionStorage.removeItem(KEY)
    } catch {
      // Then the exam lasts as long as this page is open.
    }
  }

  const finish = ({ level, questions, answers }: Exam) => {
    const reviewed = questions.map((q, i) => ({
      question: (q.type === "build" ? q.english : q.question).slice(0, 400),
      given: (answers[i] ?? "").slice(0, 400),
      right: rightAnswer(q),
      why: q.why,
      ok: isRight(q, answers[i] ?? ""),
    }))
    const attempt: Attempt = {
      id: newId(),
      level,
      score: reviewed.filter((a) => a.ok).length,
      total: questions.length,
      answers: reviewed,
    }
    change({ type: "mock", id: attempt.id, value: attempt, at: Date.now() })
    setExam(null)
    setResult(attempt)
    window.scrollTo(0, 0)
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      {exam ? (
        <Running
          key={exam.index}
          exam={exam}
          onAnswer={(value) => {
            const answers = [...exam.answers]
            answers[exam.index] = value
            const next = { ...exam, answers, index: exam.index + 1 }
            if (next.index < exam.questions.length) setExam(next)
            else finish(next)
          }}
          onStop={() => setExam(null)}
        />
      ) : result ? (
        <>
          <PageTitle>{t.exam.score}</PageTitle>
          <p className="text-6xl font-bold tracking-tight" role="status">
            {result.score}
            <span className="text-muted-foreground">/{result.total}</span>
          </p>
          <Button className="self-start" onClick={() => setResult(null)}>
            {t.exam.newExam}
          </Button>
          <h2 className="mt-4 text-xl font-bold">{t.exam.review}</h2>
          <Review attempt={result} />
        </>
      ) : (
        <Start
          onStart={(level, questions) =>
            setExam({ level, questions, answers: [], index: 0 })
          }
        />
      )}
    </div>
  )
}

function Start(p: { onStart: (level: Level, questions: Exercise[]) => void }) {
  const [level, setLevel] = useLevel()
  const { state } = useStore()
  const { data, failed, retry } = useLoaded(level, loadBoth)
  const past = Object.values(state.mocks)
    .filter((m) => m.value.level === level)
    .sort((a, b) => b.at - a.at)
  return (
    <>
      <PageTitle>{t.exam.title}</PageTitle>
      <LevelPicker value={level} onChange={setLevel} />
      <p className="max-w-prose text-lg">{t.exam.intro(EXAM_LENGTH)}</p>
      {failed ? (
        <LoadFailed retry={retry} />
      ) : (
        <Button
          size="lg"
          className="w-full sm:w-fit"
          disabled={!data}
          onClick={() =>
            data && p.onStart(level, makeExam(data.cards, data.topics))
          }
        >
          {!data && <Spinner />}
          {t.exam.start(t.levels[level])}
        </Button>
      )}
      <h2 className="mt-6 text-xl font-bold">{t.exam.past}</h2>
      {past.length ? (
        <Accordion className="rounded-2xl border bg-card px-4">
          {past.map(({ value, at }) => (
            <AccordionItem key={value.id} value={value.id}>
              <AccordionTrigger className="min-h-14 items-center text-lg">
                <span>
                  {value.score}/{value.total}
                  <span className="ml-3 text-base font-normal text-muted-foreground">
                    {new Date(at).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="text-base">
                <Review attempt={value} />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ) : (
        <p className="text-muted-foreground">{t.exam.none}</p>
      )}
    </>
  )
}

function Running(p: {
  exam: Exam
  onAnswer: (value: string) => void
  onStop: () => void
}) {
  const { questions, index, level } = p.exam
  const question = questions[index]
  const [value, setValue] = useState("")
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">
          {t.levels[level]}: {t.exam.question(index + 1, questions.length)}
        </h1>
        <Confirm
          trigger={<Button variant="ghost">{t.exam.leave}</Button>}
          title={t.exam.leaveTitle}
          text={t.exam.leaveText}
          cancel={t.exam.keepGoing}
          action={t.exam.leave}
          onConfirm={p.onStop}
        />
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-secondary"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${(index / questions.length) * 100}%` }}
        />
      </div>
      <form
        className="rounded-2xl border bg-card p-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (isComplete(question, value)) p.onAnswer(value)
        }}
      >
        <ExerciseInput
          exercise={question}
          value={value}
          onChange={setValue}
          locked={false}
        />
        <div className="mt-6 flex gap-2">
          <Button
            type="submit"
            size="lg"
            className="flex-1 sm:flex-none"
            disabled={!isComplete(question, value)}
          >
            {index + 1 < questions.length ? t.exam.next : t.exam.submit}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => p.onAnswer("")}
          >
            {t.exam.skip}
          </Button>
        </div>
      </form>
    </>
  )
}

const Review = ({ attempt }: { attempt: Attempt }) => (
  <ol className="flex flex-col gap-3">
    {attempt.answers.map((a, i) => (
      <li key={i} className="flex gap-3 rounded-2xl border bg-card p-4">
        {a.ok ? (
          <CheckIcon
            className="mt-0.5 size-5 shrink-0 text-good"
            aria-label={t.exercise.correct}
          />
        ) : (
          <XIcon
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-label={t.exercise.notCorrect}
          />
        )}
        <div className="min-w-0">
          <p className="font-medium">{a.question}</p>
          {!a.ok && (
            <p>
              {t.exam.given}{" "}
              {a.given ? <s lang="de">{a.given}</s> : t.exam.noAnswer}
            </p>
          )}
          <p>
            {t.exercise.answer} <strong lang="de">{a.right}</strong>
          </p>
          <p className="text-muted-foreground">{a.why}</p>
        </div>
      </li>
    ))}
  </ol>
)
