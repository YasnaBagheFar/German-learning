import { LinkButton } from "@/components/app/link-button.tsx"
import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListIcon,
  RotateCcwIcon,
  SearchIcon,
  ShuffleIcon,
} from "lucide-react"
import { CardRow } from "@/components/app/card-row.tsx"
import { FlashCard } from "@/components/app/flash-card.tsx"
import { PageTitle } from "@/components/app/layout.tsx"
import {
  rememberPlace,
  Segments,
  setLevel,
  useLevel,
} from "@/components/app/level-picker.tsx"
import { say } from "@/components/app/sound.tsx"
import { Loading, LoadFailed, Notice } from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Toggle } from "@/components/ui/toggle"
import { t } from "@/i18n/en.ts"
import { loadCards, useLoaded } from "@/lib/content.ts"
import {
  search,
  shows,
  SHOWS,
  shuffle,
  useOwnCards,
  type Show,
} from "@/lib/deck.ts"
import { change, getStore, useStore } from "@/lib/store.ts"
import {
  canSpeak,
  isLevel,
  LEVELS,
  spokenWord,
  type Card,
  type Level,
} from "@shared/content.ts"

type Deck = Level | "own"
const loadDeck = async (deck: Deck): Promise<Card[]> =>
  deck === "own" ? [] : loadCards(deck)

export default function StudyPage() {
  const [params, setParams] = useSearchParams()
  const [savedLevel] = useLevel()
  const wanted = params.get("deck")
  const deck: Deck = isLevel(wanted) || wanted === "own" ? wanted : savedLevel
  const show = SHOWS.find((s) => s === params.get("show")) ?? "learn"
  const mixed = params.has("shuffle")
  const list = params.has("list")
  const wantedLevel = params.get("level")
  const ownLevel = deck === "own" && isLevel(wantedLevel) ? wantedLevel : ""

  const own = useOwnCards()
  const loaded = useLoaded(deck, loadDeck)
  const cards = useMemo(
    () =>
      deck === "own"
        ? own.filter((c) => !ownLevel || c.level === ownLevel)
        : loaded.data,
    [deck, own, ownLevel, loaded.data]
  )
  const topics = useMemo(
    () => [...new Set(cards?.map((c) => c.topic))],
    [cards]
  )
  const wantedTopic = params.get("topic") ?? ""
  const topic = !cards || topics.includes(wantedTopic) ? wantedTopic : ""

  const set = (values: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values))
      if (value) next.set(key, value)
      else next.delete(key)
    setParams(next, { replace: true })
  }

  const place = new URLSearchParams({ deck })
  if (topic) place.set("topic", topic)
  if (show !== "learn") place.set("show", show)
  if (mixed) place.set("shuffle", "1")
  if (ownLevel) place.set("level", ownLevel)
  const path = `/study?${place}`

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3">
      <div className="max-md:sr-only">
        <PageTitle>{t.study.title}</PageTitle>
      </div>
      <Segments<Deck>
        label={t.study.deck}
        value={deck}
        options={[
          ...LEVELS.map((value) => ({ value, label: t.levels[value] })),
          { value: "own", label: t.study.own },
        ]}
        onChange={(value) => {
          if (value !== "own") setLevel(value)
          set({ deck: value, topic: "", level: "" })
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        {deck === "own" && (
          <NativeSelect
            className="col-span-2 w-full"
            aria-label={t.common.level}
            value={ownLevel}
            onChange={(e) => set({ level: e.target.value, topic: "" })}
          >
            <NativeSelectOption value="">
              {t.study.allLevels}
            </NativeSelectOption>
            {LEVELS.map((l) => (
              <NativeSelectOption key={l} value={l}>
                {t.levels[l]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        <NativeSelect
          className="w-full"
          aria-label={t.study.topic}
          value={topic}
          onChange={(e) => set({ topic: e.target.value })}
        >
          <NativeSelectOption value="">{t.study.allTopics}</NativeSelectOption>
          {(topics.length ? topics : [topic].filter(Boolean)).map((x) => (
            <NativeSelectOption key={x} value={x}>
              {x}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          aria-label={t.study.show}
          value={show}
          onChange={(e) => set({ show: e.target.value })}
        >
          {SHOWS.map((s) => (
            <NativeSelectOption key={s} value={s}>
              {t.study.statuses[s]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {loaded.failed ? (
        <LoadFailed retry={loaded.retry} />
      ) : !cards ? (
        <Loading />
      ) : list ? (
        <CardList
          key={`${deck}|${topic}|${show}|${ownLevel}`}
          cards={cards.filter((c) => !topic || c.topic === topic)}
          show={show}
          onBack={() => set({ list: "" })}
        />
      ) : (
        <Round
          key={`${path}|${deck === "own" && !own.length}`}
          cards={cards}
          pick={(c) => !topic || c.topic === topic}
          show={show}
          mixed={mixed}
          own={deck === "own"}
          path={path}
          onShuffle={(on) => set({ shuffle: on ? "1" : "" })}
          onList={() => set({ list: "1" })}
          onShow={(s) => set({ show: s })}
        />
      )}
    </div>
  )
}

function Round(p: {
  cards: Card[]
  pick: (card: Card) => boolean
  show: Show
  mixed: boolean
  own: boolean
  path: string
  onShuffle: (on: boolean) => void
  onList: () => void
  onShow: (show: Show) => void
}) {
  // The order stays as it was at the start, while cards get marked.
  const deal = (filter: (card: Card) => boolean) => {
    const ids = p.cards.filter(filter).map((c) => c.id)
    return p.mixed ? shuffle(ids) : ids
  }
  const fits = (card: Card) => {
    const { state } = getStore()
    return p.pick(card) && shows(p.show, state.marks[card.id])
  }
  const [order, setOrder] = useState(() => deal(fits))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [results, setResults] = useState<Record<string, boolean>>({})

  const byId = useMemo(() => new Map(p.cards.map((c) => [c.id, c])), [p.cards])
  const round = order.filter((id) => byId.has(id))
  const card = byId.get(round[index])

  const go = (to: number) => {
    if (to < 0 || to > round.length) return
    setIndex(to)
    setFlipped(false)
  }
  const mark = (known: boolean) => {
    if (!card) return
    change({ type: "mark", id: card.id, known, at: Date.now() })
    rememberPlace(p.path)
    setResults((r) => ({ ...r, [card.id]: known }))
    go(index + 1)
  }
  const restart = (ids: string[]) => {
    setOrder(ids)
    setResults({})
    setIndex(0)
    setFlipped(false)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const { key } = event
      const radio = target.matches("input[type=radio]")
      // Arrows and Space keep their usual meaning in the level picker.
      if (radio && !["1", "2", "l"].includes(key)) return
      if (!radio && target.closest("input, textarea, select, [role=dialog]"))
        return
      if (key === " " || key === "Enter") {
        // A focused button does its own work.
        if (target.closest("button, a")) return
        setFlipped((f) => !f)
      } else if (key === "1") mark(false)
      else if (key === "2") mark(true)
      else if (key === "ArrowLeft") go(index - 1)
      else if (key === "ArrowRight") go(index + 1)
      else if (key === "l" && card && canSpeak(card.word))
        void say(spokenWord(card), card.own)
      else return
      event.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  if (!round.length)
    return p.own && !p.cards.length ? (
      <Notice title={t.study.empty} text={t.study.emptyOwn}>
        <LinkButton to="/material">{t.study.addCard}</LinkButton>
      </Notice>
    ) : (
      <Notice
        title={t.study.empty}
        text={p.show === "learn" ? t.study.emptyLearn : t.study.emptyOther}
      >
        <Button onClick={() => p.onShow("all")}>{t.study.showAll}</Button>
      </Notice>
    )

  if (!card) {
    const marks = Object.values(results)
    const again = round.filter((id) => results[id] === false)
    return (
      <Notice
        title={t.study.done}
        text={t.study.doneText(
          marks.filter(Boolean).length,
          marks.filter((known) => !known).length
        )}
      >
        {again.length > 0 && (
          <Button onClick={() => restart(p.mixed ? shuffle(again) : again)}>
            {t.study.repeatNotYet}
          </Button>
        )}
        <Button
          variant={again.length ? "outline" : "default"}
          onClick={() => restart(deal(fits))}
        >
          {t.study.again}
        </Button>
      </Notice>
    )
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <p
          className="flex-1 pl-1 text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          {t.study.position(index + 1, round.length)}
        </p>
        <Toggle
          pressed={p.mixed}
          onPressedChange={p.onShuffle}
          className="px-3"
        >
          <ShuffleIcon aria-hidden="true" />
          {t.study.shuffle}
        </Toggle>
        <Button variant="ghost" className="px-3" onClick={p.onList}>
          <ListIcon aria-hidden="true" />
          {t.study.list}
        </Button>
      </div>
      <FlashCard
        key={card.id}
        card={card}
        flipped={flipped}
        onFlip={() => setFlipped(!flipped)}
      />
      <div className="mt-1 grid grid-cols-[auto_1fr_1fr_auto] gap-2">
        <Button
          variant="ghost"
          className="h-14 w-11 px-0"
          disabled={index === 0}
          aria-label={t.study.previous}
          onClick={() => go(index - 1)}
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="border-input px-2"
          onClick={() => mark(false)}
        >
          <RotateCcwIcon aria-hidden="true" />
          {t.study.notYet}
        </Button>
        <Button size="lg" className="px-2" onClick={() => mark(true)}>
          <CheckIcon aria-hidden="true" />
          {t.study.know}
        </Button>
        <Button
          variant="ghost"
          className="h-14 w-11 px-0"
          aria-label={t.study.next}
          onClick={() => go(index + 1)}
        >
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
      <p className="hidden pt-3 text-center text-sm text-muted-foreground pointer-fine:block">
        {t.study.keys}
      </p>
    </>
  )
}

const PAGE = 40

function CardList(p: { cards: Card[]; show: Show; onBack: () => void }) {
  const { state } = useStore()
  const [text, setText] = useState("")
  const [count, setCount] = useState(PAGE)
  const found = search(p.cards, text).filter((c) =>
    shows(p.show, state.marks[c.id])
  )
  return (
    <>
      <Button variant="ghost" className="-ml-2 self-start" onClick={p.onBack}>
        <ChevronLeftIcon aria-hidden="true" />
        {t.study.backToCards}
      </Button>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t.study.search}
          placeholder={t.study.search}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setCount(PAGE)
          }}
        />
      </InputGroup>
      <p className="pl-1 text-muted-foreground" role="status">
        {t.study.results(found.length)}
      </p>
      <ul className="flex flex-col gap-2">
        {found.slice(0, count).map((c) => {
          const mark = state.marks[c.id]
          return (
            <CardRow
              key={c.id}
              card={c}
              note={mark && (mark.known ? t.study.know : t.study.notYet)}
            />
          )
        })}
      </ul>
      {found.length > count && (
        <Button variant="outline" onClick={() => setCount(count + PAGE)}>
          {t.study.more}
        </Button>
      )}
    </>
  )
}
