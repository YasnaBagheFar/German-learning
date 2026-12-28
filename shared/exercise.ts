import type { Exercise } from "./content.ts"

/** Cuts a sentence into words without its punctuation. */
export const splitWords = (sentence: string) =>
  sentence
    .replace(/[.,!?;:]/g, "")
    .split(/\s+/)
    .filter(Boolean)

/** Small slips that do not matter: capitals, spaces, ae for ä, final marks. */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[.,!?;:]/g, " ")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/\s+/g, " ")
    .trim()

export const rightAnswer = (e: Exercise) =>
  e.type === "choice" ? e.answer : e.answers[0]

export const isRight = (e: Exercise, given: string) =>
  e.type === "choice"
    ? given === e.answer
    : e.answers.some((a) => normalize(a) === normalize(given))

/** "Wir sind müde." -> "wir sind müde." A capital would give the start away. */
export const firstWordSmall = (sentence: string) =>
  sentence.startsWith("Sie ")
    ? sentence
    : sentence[0].toLowerCase() + sentence.slice(1)

/** What is missing before an answer can be checked. */
export const isComplete = (e: Exercise, given: string) =>
  e.type === "build"
    ? splitWords(given).length === splitWords(e.answers[0]).length
    : !!given.trim()
