import { shuffle } from "@/lib/deck.ts"
import { t } from "@/i18n/en.ts"
import {
  withArticle,
  type Card,
  type Exercise,
  type Topic,
} from "@shared/content.ts"

export const GRAMMAR_QUESTIONS = 12
export const WORD_QUESTIONS = 8
export const EXAM_LENGTH = GRAMMAR_QUESTIONS + WORD_QUESTIONS

/** A new mix every time: grammar from different topics, and words. */
export function makeExam(cards: Card[], topics: Topic[]): Exercise[] {
  const grammar = shuffle(topics)
    .slice(0, GRAMMAR_QUESTIONS)
    .map((topic) => shuffle(topic.exercises)[0])
  const nouns = shuffle(
    cards.filter((c) => c.articles?.length === 1 && !c.pluralOnly)
  ).slice(0, 3)
  const words = shuffle(
    cards.filter((c) => c.kind !== "phrase" && !nouns.includes(c))
  ).slice(0, WORD_QUESTIONS - nouns.length)
  return shuffle([
    ...grammar,
    ...nouns.map(articleQuestion),
    ...words.map((c) => meaningQuestion(c, cards)),
  ])
}

const articleQuestion = (card: Card): Exercise => ({
  id: `${card.id}-article`,
  type: "choice",
  question: t.exam.article(card.word),
  options: ["der", "die", "das"],
  answer: card.articles![0],
  why: t.exam.articleWhy(withArticle(card), card.meaning),
})

const wordsOf = (s: string) =>
  (s.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => w !== "the")

function meaningQuestion(card: Card, cards: Card[]): Exercise {
  // Wrong options are the same kind of word and share no word with the others.
  const options = [card.meaning]
  const others = shuffle(cards.filter((c) => c.topic !== card.topic))
  const alike = others.filter((c) => c.kind === card.kind)
  // Some kinds are rare at a level, so other words fill up the options.
  for (const other of [...alike, ...others]) {
    if (options.length === 3) break
    const taken = options.flatMap(wordsOf)
    if (options.includes(other.meaning)) continue
    if (wordsOf(other.meaning).some((w) => taken.includes(w))) continue
    options.push(other.meaning)
  }
  return {
    id: `${card.id}-meaning`,
    type: "choice",
    question: t.exam.meaning(withArticle(card)),
    options,
    answer: card.meaning,
    why: card.example
      ? t.exam.meaningWhy(card.example.de, card.example.en)
      : "",
  }
}
