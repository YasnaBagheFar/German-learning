// Types and small helpers shared by the app, the server, the scripts and the tests.

export const LEVELS = ["a1", "a2", "b1"] as const
export type Level = (typeof LEVELS)[number]
export const isLevel = (x: unknown): x is Level => LEVELS.includes(x as Level)

export const CARDS_PER_LEVEL = 300

export const KINDS = ["noun", "verb", "adjective", "adverb", "phrase"] as const
export type Kind = (typeof KINDS)[number]
export type Article = "der" | "die" | "das"

export type Pair = { de: string; en: string }

export type Card = {
  id: string
  topic: string
  kind: Kind
  /** Without the article: "Bahnhof", "aufstehen" */
  word: string
  /** Nouns only. Two entries for nouns with two articles. */
  articles?: Article[]
  /** Nouns only, with article: "die Bahnhöfe". null means there is no plural. */
  plural?: string | null
  /** Nouns that only exist in the plural, such as "die Eltern" */
  pluralOnly?: boolean
  /** Verbs: "er steht auf, stand auf, ist aufgestanden". Adjectives: comparison. */
  forms?: string
  meaning: string
  example?: Pair
  /** Set for cards a learner added */
  own?: true
  level?: Level
}

export type Table = { caption: string; head: string[]; rows: string[][] }

export type Exercise = { id: string; why: string } & (
  | { type: "gap"; question: string; answers: string[] }
  | { type: "choice"; question: string; options: string[]; answer: string }
  /** answers[0] is cut into words. The others are correct orders too. */
  | { type: "build"; english: string; answers: string[] }
)

export type Topic = {
  id: string
  title: string
  titleDe: string
  text: string[]
  tables: Table[]
  examples: Pair[]
  mistakes: { wrong: string; right: string; why: string }[]
  phrases: Pair[]
  exercises: Exercise[]
}

/** "der Bahnhof", "der/die Verwandte", "aufstehen" */
export function withArticle(card: Pick<Card, "word" | "articles">): string {
  return card.articles?.length
    ? `${card.articles.join("/")} ${card.word}`
    : card.word
}

// ---------------------------------------------------------------- Card colours

export type Tone = "die" | "der" | "das" | "verb" | "adjective" | "adverb"

/** One tone, two tones for two-article nouns, or none for neutral cards. */
export function tonesOf(
  card: Pick<Card, "kind" | "articles" | "pluralOnly">
): Tone[] {
  if (card.kind === "noun")
    // "die Eltern" is plural, not feminine, so it stays neutral.
    return card.pluralOnly ? [] : (card.articles ?? []).slice(0, 2)
  return card.kind === "phrase" ? [] : [card.kind]
}

// ----------------------------------------------------------------------- Audio

export const VOICE = "thorsten-high-1"
export const VOICE_TEST =
  "Hallo! Wenn du diesen Satz hörst, funktioniert der Ton."

/** What the voice says for a card word: "der Joghurt, das Joghurt" */
export function spokenWord(card: Pick<Card, "word" | "articles">): string {
  return card.articles?.length
    ? card.articles.map((a) => `${a} ${card.word}`).join(", ")
    : card.word
}

/** Phrases with a gap ("Ich komme aus ...") have no recording. */
export const canSpeak = (text: string) => !text.includes("...")

/**
 * File name of the recording for a text. It depends on the text and the voice,
 * so a changed sentence gets a new file and old files can be cached forever.
 */
export function audioFile(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (const ch of `${VOICE}|${text}`) {
    const c = ch.codePointAt(0)!
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (
    (h2 >>> 0).toString(16).padStart(8, "0") +
    (h1 >>> 0).toString(16).padStart(8, "0") +
    ".mp3"
  )
}
