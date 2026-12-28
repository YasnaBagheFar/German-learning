import { useMemo } from "react"
import { useStore } from "@/lib/store.ts"
import type { LearnerState } from "@shared/state.ts"
import { withArticle, type Card } from "@shared/content.ts"

export const SHOWS = ["learn", "notyet", "known", "all"] as const
export type Show = (typeof SHOWS)[number]

export const shows = (show: Show, mark: { known: boolean } | undefined) =>
  show === "all" ||
  (show === "learn" && !mark?.known) ||
  (show === "notyet" && mark?.known === false) ||
  (show === "known" && !!mark?.known)

export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The learner's own cards, newest first. */
export const ownCards = (state: LearnerState): Card[] =>
  Object.values(state.cards)
    .sort((a, b) => b.at - a.at)
    .map((x) => x.value)

export function useOwnCards() {
  const { state } = useStore()
  return useMemo(() => ownCards(state), [state])
}

const plain = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss")

/** Finds cards by German or English. "schon" finds "schön" too. */
export function search(cards: Card[], text: string): Card[] {
  const words = plain(text).split(/\s+/).filter(Boolean)
  if (!words.length) return cards
  return cards.filter((c) => {
    const all = plain([withArticle(c), c.plural, c.forms, c.meaning].join(" "))
    return words.every((w) => all.includes(w))
  })
}

/** The same word with the same article counts as the same card. */
export const wordKey = (card: Pick<Card, "word" | "articles">) =>
  withArticle(card).toLowerCase().replace(/\s+/g, " ").trim()
