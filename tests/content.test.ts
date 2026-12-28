import { existsSync, readdirSync, statSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { audioList } from "../scripts/audio-list.ts"
import { loadContent } from "../scripts/content.ts"
import {
  audioFile,
  LEVELS,
  spokenWord,
  tonesOf,
  withArticle,
} from "../shared/content.ts"
import { splitWords } from "../shared/exercise.ts"

const audio = resolve(import.meta.dirname, "../public/audio")
const topicCount = { a1: 12, a2: 14, b1: 18 }
const all = LEVELS.map((level) => ({ level, ...loadContent(level) }))

describe.each(all)("level $level", ({ level, cards, topics }) => {
  it("has 300 cards", () => expect(cards).toHaveLength(300))
  it(`has the right number of grammar topics`, () =>
    expect(topics).toHaveLength(topicCount[level]))

  it("has complete cards", () => {
    for (const c of cards) {
      expect(c.id, c.id).toMatch(new RegExp(`^${level}-[a-z0-9-]+$`))
      expect(c.topic && c.word && c.meaning, c.id).toBeTruthy()
      expect(c.example?.de, c.id).toMatch(/[.!?]$/)
      expect(c.example?.en, c.id).toMatch(/[.!?]$/)
      if (c.kind === "noun") {
        expect(c.articles?.length, c.id).toBeGreaterThan(0)
        for (const a of c.articles!) expect(["der", "die", "das"]).toContain(a)
        expect(c.word[0], c.id).toBe(c.word[0].toUpperCase())
        // A plural, or a clear statement that there is none.
        if (!c.pluralOnly)
          expect(c.plural === null || c.plural!.startsWith("die "), c.id).toBe(
            true
          )
      } else expect(c.articles, c.id).toBeUndefined()
      if (c.kind === "verb") expect(c.forms, c.id).toMatch(/^(er|es) /)
    }
  })

  it("has a recording for every word and example", () => {
    for (const c of cards)
      for (const text of [spokenWord(c), c.example!.de])
        expect(existsSync(resolve(audio, audioFile(text))), text).toBe(true)
  })

  it("has complete grammar topics", () => {
    for (const t of topics) {
      expect(t.text.length, t.id).toBeGreaterThan(0)
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(3)
      expect(t.examples.length, t.id).toBeLessThanOrEqual(5)
      expect(t.mistakes.length, t.id).toBeGreaterThan(0)
      for (const table of t.tables)
        for (const row of table.rows)
          expect(row.length, `${t.id} ${table.caption}`).toBe(table.head.length)
      const types = new Set(t.exercises.map((e) => e.type))
      expect([...types].sort(), t.id).toEqual(["build", "choice", "gap"])
    }
  })

  it("has exercises that can be solved", () => {
    for (const e of topics.flatMap((t) => t.exercises)) {
      expect(e.why, e.id).toBeTruthy()
      if (e.type === "gap") {
        expect(e.question.split("___"), e.id).toHaveLength(2)
        expect(e.answers[0], e.id).toBeTruthy()
      } else if (e.type === "choice") {
        expect(e.options, e.id).toContain(e.answer)
        expect(new Set(e.options).size, e.id).toBe(3)
      } else {
        const words = (s: string) =>
          splitWords(s)
            .map((w) => w.toLowerCase())
            .sort()
        for (const other of e.answers)
          expect(words(other), e.id).toEqual(words(e.answers[0]))
      }
    }
  })
})

it("uses every ID, word and example only once", () => {
  const cards = all.flatMap((x) => x.cards)
  expect(cards).toHaveLength(900)
  expect(new Set(cards.map((c) => c.id)).size).toBe(900)
  expect(new Set(cards.map(withArticle)).size).toBe(900)
  expect(new Set(cards.map((c) => c.example!.de)).size).toBe(900)
  const exercises = all.flatMap((x) => x.topics.flatMap((t) => t.exercises))
  expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length)
})

it("has audio for all texts, nothing extra, and stays small", () => {
  const list = audioList()
  const files = readdirSync(audio)
  expect(files.sort()).toEqual(list.map((x) => x.file).sort())
  const sizes = files.map((f) => statSync(resolve(audio, f)).size)
  expect(Math.min(...sizes)).toBeGreaterThan(2000)
  expect(sizes.reduce((a, b) => a + b) / 1e6).toBeLessThan(40)
})

it("gives cards the right colours", () => {
  const cards = all.flatMap((x) => x.cards)
  const tones = (id: string) => tonesOf(cards.find((c) => c.id === id)!)
  expect(tones("a1-die-frau")).toEqual(["die"])
  expect(tones("a1-der-tisch")).toEqual(["der"])
  expect(tones("a1-das-haus")).toEqual(["das"])
  expect(tones("a2-der-das-joghurt")).toEqual(["der", "das"])
  expect(tones("a1-kochen")).toEqual(["verb"])
  expect(tones("a1-billig")).toEqual(["adjective"])
  expect(tones("a1-heute")).toEqual(["adverb"])
  expect(tones("a1-und")).toEqual([])
  expect(tones("a1-die-eltern")).toEqual([])
})
