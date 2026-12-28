import { useEffect, useId, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { t } from "@/i18n/en.ts"
import { loadCards } from "@/lib/content.ts"
import { ownCards, wordKey } from "@/lib/deck.ts"
import { getStore } from "@/lib/store.ts"
import {
  KINDS,
  LEVELS,
  type Article,
  type Kind,
  type Level,
} from "@shared/content.ts"
import type { OwnCard } from "@shared/state.ts"

const ARTICLES: Article[] = ["der", "die", "das"]

/** Every word that is already in a deck, to notice double cards. */
export async function knownWords(except?: string): Promise<Set<string>> {
  const built = await Promise.all(LEVELS.map(loadCards))
  return new Set(
    [...built.flat(), ...ownCards(getStore().state)]
      .filter((c) => c.id !== except)
      .map(wordKey)
  )
}

type Values = {
  kind: Kind
  word: string
  articles: Article[]
  pluralOnly: boolean
  plural: string
  forms: string
  meaning: string
  de: string
  en: string
  level: Level
  topic: string
}

/** The fields of one card, for a new card, an old one, or one from a photo. */
export function CardForm(p: {
  id: string
  card?: Partial<OwnCard>
  level: Level
  onSave: (card: OwnCard) => void
  onCancel: () => void
}) {
  const id = useId()
  const [v, setV] = useState<Values>({
    kind: p.card?.kind ?? "noun",
    word: p.card?.word ?? "",
    articles: p.card?.articles ?? [],
    pluralOnly: p.card?.pluralOnly ?? false,
    plural: p.card?.plural ?? "",
    forms: p.card?.forms ?? "",
    meaning: p.card?.meaning ?? "",
    de: p.card?.example?.de ?? "",
    en: p.card?.example?.en ?? "",
    level: p.card?.level ?? p.level,
    topic: p.card?.topic ?? "",
  })
  const [tried, setTried] = useState(false)
  const [known, setKnown] = useState<Set<string>>()
  useEffect(() => {
    let current = true
    knownWords(p.id).then(
      (words) => current && setKnown(words),
      () => {}
    )
    return () => {
      current = false
    }
  }, [p.id])

  const noun = v.kind === "noun"
  // "die Uhr" typed into the word field: move the article to its own field.
  const typed = noun && /^(der|die|das)\s+(.+)/i.exec(v.word.trim())
  const word = typed ? typed[2] : v.word.trim()
  const articles = v.pluralOnly
    ? (["die"] as Article[])
    : typed && !v.articles.length
      ? [typed[1].toLowerCase() as Article]
      : v.articles
  const missing = {
    word: !word,
    article: noun && !articles.length,
    meaning: !v.meaning.trim(),
  }
  const double =
    word && known?.has(wordKey({ word, articles: noun ? articles : [] }))

  const set = (change: Partial<Values>) => setV({ ...v, ...change })
  const field = (
    name: "word" | "plural" | "forms" | "meaning" | "de" | "en" | "topic",
    label: string,
    more: {
      hint?: string
      error?: string
      optional?: boolean
      max?: number
      lang?: string
      placeholder?: string
    } = {}
  ) => (
    <Field data-invalid={!!more.error}>
      <FieldLabel htmlFor={`${id}-${name}`}>
        {label}
        {more.optional && (
          <span className="font-normal text-muted-foreground">
            ({t.form.optional})
          </span>
        )}
      </FieldLabel>
      <Input
        id={`${id}-${name}`}
        lang={more.lang}
        maxLength={more.max ?? 120}
        placeholder={more.placeholder}
        autoComplete="off"
        autoCapitalize={name === "word" && !noun ? "none" : undefined}
        aria-invalid={!!more.error}
        aria-describedby={
          more.error || more.hint ? `${id}-${name}-hint` : undefined
        }
        value={v[name]}
        onChange={(e) => set({ [name]: e.target.value })}
      />
      {more.error ? (
        <FieldError id={`${id}-${name}-hint`}>{more.error}</FieldError>
      ) : (
        more.hint && (
          <FieldDescription id={`${id}-${name}-hint`}>
            {more.hint}
          </FieldDescription>
        )
      )}
    </Field>
  )

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        setTried(true)
        if (Object.values(missing).some(Boolean)) return
        p.onSave({
          id: p.id,
          own: true,
          level: v.level,
          topic: v.topic.trim() || t.form.defaultTopic,
          kind: v.kind,
          word,
          ...(noun && {
            articles,
            plural: v.pluralOnly ? null : v.plural.trim() || null,
            ...(v.pluralOnly && { pluralOnly: true }),
          }),
          ...(!noun && v.forms.trim() && { forms: v.forms.trim() }),
          meaning: v.meaning.trim(),
          ...((v.de.trim() || v.en.trim()) && {
            example: { de: v.de.trim(), en: v.en.trim() },
          }),
        })
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`${id}-kind`}>{t.form.kind}</FieldLabel>
          <NativeSelect
            id={`${id}-kind`}
            className="w-full"
            value={v.kind}
            onChange={(e) => set({ kind: e.target.value as Kind })}
          >
            {KINDS.map((k) => (
              <NativeSelectOption key={k} value={k}>
                {t.form.kinds[k]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {field("word", noun ? t.form.wordNoun : t.form.word, {
          lang: "de",
          error: tried && missing.word ? t.form.needWord : undefined,
        })}
        {double && (
          <p role="status" className="-mt-2 font-medium">
            {t.form.duplicate}
          </p>
        )}
        {noun && (
          <>
            <Field data-invalid={tried && missing.article}>
              <FieldLabel id={`${id}-article`}>{t.form.article}</FieldLabel>
              <ToggleGroup
                multiple
                aria-labelledby={`${id}-article`}
                variant="outline"
                lang="de"
                className="w-full"
                disabled={v.pluralOnly}
                value={articles}
                // The third choice replaces the oldest one.
                onValueChange={(a) =>
                  set({ articles: (a as Article[]).slice(-2) })
                }
              >
                {ARTICLES.map((a) => (
                  <ToggleGroupItem
                    key={a}
                    value={a}
                    className="flex-1 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    {a}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {tried && missing.article ? (
                <FieldError>{t.form.needArticle}</FieldError>
              ) : (
                <FieldDescription>{t.form.articleHint}</FieldDescription>
              )}
            </Field>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={v.pluralOnly}
                onChange={(e) => set({ pluralOnly: e.target.checked })}
              />
              {t.form.pluralOnly}
            </label>
            {!v.pluralOnly &&
              field("plural", t.form.plural, {
                hint: t.form.pluralHint,
                optional: true,
                lang: "de",
              })}
          </>
        )}
        {(v.kind === "verb" || v.kind === "adjective") &&
          field("forms", t.form.verbForms, {
            hint: v.kind === "verb" ? t.form.verbHint : t.form.adjectiveHint,
            optional: true,
            lang: "de",
            max: 200,
          })}
        {field("meaning", t.form.meaning, {
          max: 200,
          error: tried && missing.meaning ? t.form.needMeaning : undefined,
        })}
        {field("de", t.form.exampleDe, {
          optional: true,
          lang: "de",
          max: 300,
        })}
        {field("en", t.form.exampleEn, { optional: true, max: 300 })}
        <div className="grid grid-cols-[1fr_2fr] gap-3">
          <Field>
            <FieldLabel htmlFor={`${id}-level`}>{t.common.level}</FieldLabel>
            <NativeSelect
              id={`${id}-level`}
              className="w-full"
              value={v.level}
              onChange={(e) => set({ level: e.target.value as Level })}
            >
              {LEVELS.map((l) => (
                <NativeSelectOption key={l} value={l}>
                  {t.levels[l]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          {field("topic", t.study.topic, {
            optional: true,
            max: 60,
            placeholder: t.form.defaultTopic,
          })}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={p.onCancel}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.save}</Button>
        </div>
      </FieldGroup>
    </form>
  )
}
