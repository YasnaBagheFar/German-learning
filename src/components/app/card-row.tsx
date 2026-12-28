import type { ReactNode } from "react"
import { formsOf, toneOf } from "@/components/app/flash-card.tsx"
import { SpeakButton } from "@/components/app/sound.tsx"
import {
  canSpeak,
  spokenWord,
  withArticle,
  type Card,
} from "@shared/content.ts"

/** One card in a list, in the colour of its card. */
export function CardRow(p: {
  card: Card
  note?: string
  before?: ReactNode
  children?: ReactNode
}) {
  const { card } = p
  const forms = formsOf(card)
  return (
    <li
      className="tone flex items-center gap-2 rounded-xl border border-foreground/10 py-2 pr-1 pl-4"
      data-tone={toneOf(card)}
    >
      {p.before}
      <div className="min-w-0 flex-1 wrap-break-word">
        <p lang="de">
          <span className="mr-2 text-lg font-bold">{withArticle(card)}</span>
          {forms && <span className="inline-block text-sm">{forms}</span>}
        </p>
        <p>{card.meaning}</p>
        {p.note && <p className="text-sm font-bold">{p.note}</p>}
      </div>
      {canSpeak(card.word) && (
        <SpeakButton text={spokenWord(card)} own={card.own} />
      )}
      {p.children}
    </li>
  )
}
