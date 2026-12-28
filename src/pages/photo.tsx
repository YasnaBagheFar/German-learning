import { LinkButton } from "@/components/app/link-button.tsx"
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import {
  CameraIcon,
  ChevronLeftIcon,
  ImagePlusIcon,
  PencilIcon,
  XIcon,
} from "lucide-react"
import { CardForm, knownWords } from "@/components/app/card-form.tsx"
import { CardRow } from "@/components/app/card-row.tsx"
import { PageTitle } from "@/components/app/layout.tsx"
import { LevelPicker, useLevel } from "@/components/app/level-picker.tsx"
import { Loading, Notice, Spinner } from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { t } from "@/i18n/en.ts"
import { notify } from "@/lib/notify.ts"
import { wordKey } from "@/lib/deck.ts"
import { shrink } from "@/lib/shrink.ts"
import { api, ApiError, change, newId, useStore } from "@/lib/store.ts"
import { withArticle } from "@shared/content.ts"
import { MAX_PHOTO_BYTES, MAX_PHOTOS, type PhotoCard } from "@shared/photo.ts"
import type { OwnCard } from "@shared/state.ts"

type Photo = { id: string; file: File; url: string }
type Found = { card: OwnCard; selected: boolean; duplicate: boolean }

export default function PhotoPage() {
  const { features, sync } = useStore()
  const navigate = useNavigate()
  const [level, setLevel] = useLevel()
  const [photos, setPhotos] = useState<Photo[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [found, setFound] = useState<Found[]>()
  const [editing, setEditing] = useState<OwnCard>()

  const latest = useRef(photos)
  useEffect(() => {
    latest.current = photos
  }, [photos])
  useEffect(
    () => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)),
    []
  )

  if (!features.photo)
    return sync === "loading" ? (
      <Loading />
    ) : (
      <Notice title={t.photo.off}>
        <LinkButton to="/material">{t.material.title}</LinkButton>
      </Notice>
    )

  const add = (files: FileList | null) => {
    setError("")
    const more = [...(files ?? [])].map((file) => ({
      id: newId(),
      file,
      url: URL.createObjectURL(file),
    }))
    setPhotos((old) => {
      const all = [...old, ...more]
      all.slice(MAX_PHOTOS).forEach((p) => URL.revokeObjectURL(p.url))
      return all.slice(0, MAX_PHOTOS)
    })
  }

  const read = async () => {
    setBusy(true)
    setError("")
    try {
      const images = await Promise.all(
        photos.map((p) =>
          shrink(p.file, MAX_PHOTO_BYTES / photos.length).catch((e: Error) => {
            throw new ApiError(
              400,
              e.message === "too_large" ? "too_large" : "image"
            )
          })
        )
      )
      const [{ cards }, known] = await Promise.all([
        api<{ cards: PhotoCard[] }>("/photo", { images }),
        knownWords(),
      ])
      setFound(
        cards.map((c) => {
          const duplicate = known.has(wordKey(c))
          known.add(wordKey(c))
          const card: OwnCard = {
            ...c,
            id: newId(),
            own: true,
            level,
            topic: t.photo.topic,
          }
          return { card, duplicate, selected: !duplicate }
        })
      )
      window.scrollTo(0, 0)
    } catch (e) {
      const code = e instanceof ApiError ? e.message : "other"
      setError(t.photo.errors[code] ?? t.photo.errors.other)
    }
    setBusy(false)
  }

  if (found) {
    const chosen = found.filter((f) => f.selected)
    const duplicates = found.filter((f) => f.duplicate).length
    const discard = () => {
      setFound(undefined)
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setPhotos([])
    }
    if (!found.length)
      return (
        <Notice title={t.photo.none} text={t.photo.noneText}>
          <Button onClick={discard}>{t.common.retry}</Button>
        </Notice>
      )
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <PageTitle>{t.photo.foundTitle}</PageTitle>
        <p className="text-lg">
          {t.photo.found(found.length)}{" "}
          {duplicates > 0 && t.photo.duplicates(duplicates)} {t.photo.aiNote}
        </p>
        <div>
          <p className="mb-2 font-medium">{t.photo.level}</p>
          <LevelPicker value={level} onChange={setLevel} />
        </div>
        <Button
          variant="ghost"
          className="-ml-2 self-start"
          onClick={() => {
            const selected = chosen.length < found.length
            setFound(found.map((f) => ({ ...f, selected })))
          }}
        >
          {chosen.length < found.length
            ? t.photo.selectAll
            : t.photo.selectNone}
        </Button>
        <ul className="flex flex-col gap-2">
          {found.map((f) => (
            <CardRow
              key={f.card.id}
              card={f.card}
              note={f.duplicate ? t.photo.duplicate : undefined}
              before={
                <label className="-ml-4 flex size-11 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    className="size-6 accent-primary"
                    aria-label={t.photo.select(withArticle(f.card))}
                    checked={f.selected}
                    onChange={(e) =>
                      setFound(
                        found.map((x) =>
                          x === f ? { ...x, selected: e.target.checked } : x
                        )
                      )
                    }
                  />
                </label>
              }
            >
              <Button
                variant="ghost"
                size="icon"
                className="text-current hover:bg-current/10 hover:text-current dark:hover:bg-current/10"
                aria-label={`${t.common.edit}: ${withArticle(f.card)}`}
                onClick={() => setEditing({ ...f.card, level })}
              >
                <PencilIcon aria-hidden="true" />
              </Button>
            </CardRow>
          ))}
        </ul>
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex flex-wrap gap-2 border-t bg-background px-4 py-3 md:bottom-0">
          <Button
            size="lg"
            className="flex-1"
            disabled={!chosen.length}
            onClick={() => {
              const at = Date.now()
              // The first card on the page is the first in the list.
              chosen.forEach(({ card }, i) =>
                change({
                  type: "card",
                  id: card.id,
                  value: { ...card, level: card.level ?? level },
                  at: at - i,
                })
              )
              notify(t.photo.saved(chosen.length))
              void navigate("/material")
            }}
          >
            {t.photo.save(chosen.length)}
          </Button>
          <Button
            size="lg"
            variant="ghost"
            className="px-3 text-base"
            onClick={discard}
          >
            {t.photo.discard}
          </Button>
        </div>
        <Dialog
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(undefined)}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{t.form.editCard}</DialogTitle>
            </DialogHeader>
            {editing && (
              <CardForm
                key={editing.id}
                id={editing.id}
                card={editing}
                level={level}
                onCancel={() => setEditing(undefined)}
                onSave={(card) => {
                  setFound(
                    found.map((f) =>
                      f.card.id === card.id ? { ...f, card, selected: true } : f
                    )
                  )
                  setEditing(undefined)
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  const input = (capture: boolean) => (
    <input
      type="file"
      accept="image/*"
      capture={capture ? "environment" : undefined}
      multiple={!capture}
      className="sr-only"
      disabled={busy}
      onChange={(e) => {
        add(e.target.files)
        e.target.value = ""
      }}
    />
  )
  const full = photos.length >= MAX_PHOTOS
  const pick =
    "flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-input px-4 text-lg font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring"

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div>
        <LinkButton variant="ghost" className="-ml-3" to="/material">
          <ChevronLeftIcon aria-hidden="true" />
          {t.material.title}
        </LinkButton>
        <PageTitle>{t.photo.title}</PageTitle>
        <p className="text-lg">{t.photo.intro}</p>
      </div>
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="relative">
              <img
                src={p.url}
                alt={t.photo.page(i + 1)}
                className="aspect-3/4 w-full rounded-xl border bg-card object-cover"
              />
              <Button
                variant="secondary"
                size="icon"
                className="absolute top-1 right-1 rounded-full"
                disabled={busy}
                aria-label={t.photo.remove(i + 1)}
                onClick={() => {
                  URL.revokeObjectURL(p.url)
                  setPhotos(photos.filter((x) => x !== p))
                }}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {!full && !busy && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={pick}>
            <CameraIcon className="size-5" aria-hidden="true" />
            {t.photo.take}
            {input(true)}
          </label>
          <label className={pick}>
            <ImagePlusIcon className="size-5" aria-hidden="true" />
            {t.photo.choose}
            {input(false)}
          </label>
        </div>
      )}
      <p className="text-muted-foreground">
        {t.photo.limit(MAX_PHOTOS)} {t.photo.privacy}
      </p>
      {error && (
        <p role="alert" className="text-lg font-medium text-destructive">
          {error}
        </p>
      )}
      <Button
        size="lg"
        className="w-full sm:w-fit"
        disabled={!photos.length || busy}
        onClick={() => void read()}
      >
        {busy && <Spinner />}
        {t.photo.find}
      </Button>
      <p role="status">{busy && t.photo.reading}</p>
    </div>
  )
}
