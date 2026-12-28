import type { CSSProperties } from "react"
import { SpeakButton } from "@/components/app/sound.tsx"
import { t } from "@/i18n/en.ts"
import { cn } from "@/lib/utils.ts"
import {
  canSpeak,
  spokenWord,
  tonesOf,
  withArticle,
  type Card,
} from "@shared/content.ts"

/** The colour of a card, as a prop for an element with the class "tone". */
export const toneOf = (card: Pick<Card, "kind" | "articles" | "pluralOnly">) =>
  tonesOf(card).join(" ") || undefined

/** The line under the word: the plural of a noun, the forms of a verb. */
export function formsOf(card: Card): string | undefined {
  if (card.kind !== "noun") return card.forms
  if (card.pluralOnly) return t.study.onlyPlural
  if (card.plural) return `${t.study.pluralLabel}: ${card.plural}`
  return card.own ? undefined : t.study.noPlural
}

/** Long words get smaller instead of breaking in the middle. */
const wordSize = (text: string) => {
  const longest = Math.max(...text.split(/[\s/-]/).map((w) => w.length))
  return { "--word": `${Math.min(2.75, 27 / Math.max(longest, 1))}rem` }
}

export function FlashCard(p: {
  card: Card
  flipped: boolean
  onFlip: () => void
}) {
  const { card, flipped } = p
  const word = withArticle(card)
  const forms = formsOf(card)
  const face =
    "tone face relative flex min-h-[max(15rem,min(24rem,calc(100dvh-24.75rem)))] flex-col rounded-3xl border border-foreground/10 px-6 py-5 shadow-md sm:min-h-88"
  return (
    <div className="[perspective:1400px]" lang="de">
      <div className="flip" data-flipped={flipped}>
        {[false, true].map((back) => (
          <div
            key={String(back)}
            className={cn(face, back && "face-back")}
            data-tone={toneOf(card)}
            inert={back !== flipped}
          >
            {/* The whole card turns. The speakers lie above this button. */}
            <button
              type="button"
              onClick={p.onFlip}
              className="absolute inset-0 rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-ring"
            >
              <span className="sr-only" lang="en">
                {t.study.flip}
              </span>
            </button>
            {back ? (
              <Back card={card} word={word} />
            ) : (
              <div className="pointer-events-none relative flex flex-1 flex-col items-center text-center">
                <div className="flex flex-1 flex-col items-center justify-center gap-3">
                  <p
                    className="text-[length:var(--word)] leading-tight font-bold tracking-tight text-balance hyphens-manual"
                    style={wordSize(word) as CSSProperties}
                  >
                    {word}
                  </p>
                  {forms && <p className="text-lg text-balance">{forms}</p>}
                  {canSpeak(card.word) && (
                    <SpeakButton
                      text={spokenWord(card)}
                      own={card.own}
                      className="pointer-events-auto size-14 [&_svg:not([class*='size-'])]:size-7"
                    />
                  )}
                </div>
                <p className="text-sm" lang="en">
                  {t.study.flipHint}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function Back({ card, word }: { card: Card; word: string }) {
  return (
    <div className="pointer-events-none relative flex flex-1 flex-col justify-center gap-6">
      <div>
        <p
          className="text-3xl leading-tight font-bold tracking-tight text-balance"
          lang="en"
        >
          {card.meaning}
        </p>
        <p className="mt-2 text-lg">{word}</p>
      </div>
      {card.example?.de && (
        <div className="flex items-start gap-2 border-t border-current/25 pt-5">
          <div className="flex-1">
            <p className="text-xl leading-snug font-medium">
              {card.example.de}
            </p>
            <p className="mt-1" lang="en">
              {card.example.en}
            </p>
          </div>
          {canSpeak(card.example.de) && (
            <SpeakButton
              text={card.example.de}
              own={card.own}
              className="pointer-events-auto -mt-1.5 -mr-2"
            />
          )}
        </div>
      )}
      {card.own && (
        <p className="text-sm" lang="en">
          {t.sound.deviceNote}
        </p>
      )}
    </div>
  )
}
