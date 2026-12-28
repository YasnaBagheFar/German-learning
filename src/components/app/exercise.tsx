import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { t } from "@/i18n/en.ts"
import { shuffle } from "@/lib/deck.ts"
import { cn } from "@/lib/utils.ts"
import type { Exercise } from "@shared/content.ts"
import { firstWordSmall, splitWords } from "@shared/exercise.ts"

type Props<T extends Exercise["type"]> = {
  exercise: Extract<Exercise, { type: T }>
  value: string
  onChange: (value: string) => void
  /** After the check: nothing can be changed any more. */
  locked: boolean
}

/** The question and the place for the answer. The parent checks the answer. */
export function ExerciseInput(p: {
  exercise: Exercise
  value: string
  onChange: (value: string) => void
  locked: boolean
}) {
  const { exercise, ...rest } = p
  if (exercise.type === "gap") return <Gap exercise={exercise} {...rest} />
  if (exercise.type === "choice")
    return <Choice exercise={exercise} {...rest} />
  return <Build exercise={exercise} {...rest} />
}

const Task = ({ children }: { children: string }) => (
  <p className="text-muted-foreground">{children}</p>
)

const Question = ({ text, value }: { text: string; value: string }) => {
  const [before, after] = text.split("___")
  return (
    <p
      className="mt-1 text-2xl leading-snug font-medium text-balance"
      lang="de"
    >
      {before}
      {after !== undefined && (
        <span className="inline-block min-w-16 border-b-2 border-current text-center">
          {value || "\u00a0"}
        </span>
      )}
      {after}
    </p>
  )
}

function Gap({ exercise, value, onChange, locked }: Props<"gap">) {
  return (
    <div>
      <Task>{t.exercise.gap}</Task>
      <Question text={exercise.question} value={value} />
      <Input
        className="mt-5"
        lang="de"
        aria-label={t.exercise.yourAnswer}
        placeholder={t.exercise.yourAnswer}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        maxLength={60}
        value={value}
        readOnly={locked}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="mt-2 text-sm text-muted-foreground">{t.exercise.umlauts}</p>
    </div>
  )
}

function Choice({ exercise, value, onChange, locked }: Props<"choice">) {
  const options = useMemo(() => shuffle(exercise.options), [exercise])
  const gap = exercise.question.includes("___")
  return (
    <div>
      <Task>{t.exercise.choice}</Task>
      <Question text={exercise.question} value={gap ? value : ""} />
      <div
        className="mt-5 grid gap-2"
        role="group"
        aria-label={t.exercise.choice}
      >
        {options.map((o) => (
          <Button
            key={o}
            type="button"
            variant="outline"
            size="lg"
            aria-pressed={o === value}
            aria-disabled={locked}
            className={cn(
              "h-auto min-h-14 justify-start border-input py-2 text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground dark:aria-pressed:bg-primary"
            )}
            onClick={() => !locked && onChange(o)}
          >
            {o}
          </Button>
        ))}
      </div>
    </div>
  )
}

function Build({ exercise, onChange, locked, value }: Props<"build">) {
  const words = useMemo(() => {
    const sentence = splitWords(firstWordSmall(exercise.answers[0]))
    // A shuffle that changes nothing would give the answer away.
    for (let i = 0; i < 20; i++) {
      const mixed = shuffle(sentence)
      if (mixed.join() !== sentence.join()) return mixed
    }
    return sentence
  }, [exercise])
  const [picked, setPicked] = useState<number[]>(() => find(words, value))
  const pick = (next: number[]) => {
    if (locked) return
    setPicked(next)
    onChange(next.map((i) => words[i]).join(" "))
  }
  return (
    <div>
      <Task>{t.exercise.build}</Task>
      <p className="mt-1 text-2xl leading-snug font-medium text-balance">
        {exercise.english}
      </p>
      <div
        role="group"
        aria-label={t.exercise.yourSentence}
        lang="de"
        className="mt-5 flex min-h-16 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-input p-2"
      >
        {picked.length ? (
          picked.map((i) => (
            <Button
              key={i}
              type="button"
              className="px-3 text-lg"
              aria-label={t.exercise.removeWord(words[i])}
              onClick={() => pick(picked.filter((x) => x !== i))}
            >
              {words[i]}
            </Button>
          ))
        ) : (
          <span className="px-2 text-muted-foreground" lang="en">
            {t.exercise.tapWords}
          </span>
        )}
      </div>
      <div
        role="group"
        aria-label={t.exercise.words}
        lang="de"
        className="mt-3 flex flex-wrap gap-2"
      >
        {words.map((w, i) => (
          <Button
            key={i}
            type="button"
            variant="outline"
            className="border-input px-3 text-lg disabled:opacity-25"
            disabled={picked.includes(i)}
            onClick={() => pick([...picked, i])}
          >
            {w}
          </Button>
        ))}
      </div>
    </div>
  )
}

/** Which tiles make up a sentence that was started before. */
function find(words: string[], value: string): number[] {
  const used: number[] = []
  for (const word of value.split(" ").filter(Boolean)) {
    const i = words.findIndex((w, n) => w === word && !used.includes(n))
    if (i >= 0) used.push(i)
  }
  return used
}
