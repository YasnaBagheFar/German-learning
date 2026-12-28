import { expect, it } from "vitest"
import { loadContent } from "../scripts/content.ts"
import { LEVELS } from "../shared/content.ts"
import {
  firstWordSmall,
  isComplete,
  isRight,
  rightAnswer,
  splitWords,
} from "../shared/exercise.ts"
import { EXAM_LENGTH, makeExam } from "../src/lib/exam.ts"

it("accepts the right answer of every exercise, built from its tiles", () => {
  for (const level of LEVELS)
    for (const e of loadContent(level).topics.flatMap((t) => t.exercises)) {
      const given =
        e.type === "build"
          ? splitWords(firstWordSmall(e.answers[0])).join(" ")
          : rightAnswer(e)
      expect(isComplete(e, given), e.id).toBe(true)
      expect(isRight(e, given), e.id).toBe(true)
      expect(isRight(e, "something else"), e.id).toBe(false)
    }
})

it("makes complete exams at every level", () => {
  for (const level of LEVELS)
    for (let i = 0; i < 50; i++) {
      const { cards, topics } = loadContent(level)
      const exam = makeExam(cards, topics)
      expect(exam).toHaveLength(EXAM_LENGTH)
      expect(new Set(exam.map((q) => q.id)).size).toBe(EXAM_LENGTH)
      for (const q of exam)
        if (q.type === "choice") {
          expect(new Set(q.options).size, q.question).toBe(3)
          expect(q.options).toContain(q.answer)
        }
    }
})
