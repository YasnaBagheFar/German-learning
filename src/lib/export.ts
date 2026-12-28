import { loadCards } from "@/lib/content.ts"
import { ownCards } from "@/lib/deck.ts"
import { getStore } from "@/lib/store.ts"
import { LEVELS, withArticle } from "@shared/content.ts"

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const today = () => new Date().toISOString().slice(0, 10)

export function exportJson() {
  const { state, email } = getStore()
  download(
    `german-study-set-${today()}.json`,
    "application/json",
    JSON.stringify(
      { exported: new Date().toISOString(), email, ...state },
      null,
      2
    )
  )
}

/** A cell that starts with = + - or @ would run as a formula in Excel. */
export const csvCell = (value: string | undefined | null) => {
  const text = value ?? ""
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

/** All own cards, and every built-in card that has a mark. */
export async function exportCsv() {
  const { state } = getStore()
  const built = (await Promise.all(LEVELS.map(loadCards))).flat()
  const rows = [
    ...ownCards(state),
    ...built.filter((c) => state.marks[c.id]),
  ].map((c) => {
    const mark = state.marks[c.id]
    return [
      withArticle(c),
      c.plural,
      c.forms,
      c.meaning,
      c.example?.de,
      c.example?.en,
      c.level?.toUpperCase(),
      c.topic,
      c.own ? "yes" : "no",
      mark ? (mark.known ? "Know" : "Not yet") : "",
      mark && new Date(mark.at).toISOString(),
    ]
  })
  const head = [
    "German",
    "Plural",
    "Forms",
    "English",
    "Example",
    "Translation",
    "Level",
    "Topic",
    "Own card",
    "Mark",
    "Marked at",
  ]
  // The first character tells Excel that ä, ö and ü are UTF-8.
  download(
    `german-study-set-${today()}.csv`,
    "text/csv",
    "\ufeff" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")
  )
}
