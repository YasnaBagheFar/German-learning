import { LinkButton } from "@/components/app/link-button.tsx"
import { useId, useState } from "react"
import {
  CameraIcon,
  LayersIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { CardForm } from "@/components/app/card-form.tsx"
import { CardRow } from "@/components/app/card-row.tsx"
import { Confirm } from "@/components/app/confirm.tsx"
import { PageTitle } from "@/components/app/layout.tsx"
import { useLevel } from "@/components/app/level-picker.tsx"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { t } from "@/i18n/en.ts"
import { notify } from "@/lib/notify.ts"
import { useOwnCards } from "@/lib/deck.ts"
import { change, newId, useStore } from "@/lib/store.ts"
import { LEVELS, withArticle, type Level } from "@shared/content.ts"
import type { Note, OwnCard } from "@shared/state.ts"

export default function MaterialPage() {
  const { state, features } = useStore()
  const [level] = useLevel()
  const cards = useOwnCards() as OwnCard[]
  const notes = Object.values(state.notes)
    .sort((a, b) => b.at - a.at)
    .map((x) => x.value)
  const [card, setCard] = useState<{ id: string; card?: OwnCard }>()
  const [note, setNote] = useState<{ id: string; note?: Note }>()

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <div>
        <PageTitle>{t.material.title}</PageTitle>
        <p className="text-lg text-muted-foreground">{t.material.intro}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setCard({ id: newId() })}>
            <PlusIcon aria-hidden="true" />
            {t.material.addCard}
          </Button>
          {features.photo && (
            <LinkButton variant="outline" to="/material/photo">
              <CameraIcon aria-hidden="true" />
              {t.material.photo}
            </LinkButton>
          )}
          <Button variant="outline" onClick={() => setNote({ id: newId() })}>
            <PlusIcon aria-hidden="true" />
            {t.material.addNote}
          </Button>
        </div>
      </div>

      <section>
        <div className="mb-3 flex min-h-11 items-center justify-between">
          <h2 className="text-xl font-bold">
            {t.material.cards} {cards.length > 0 && `(${cards.length})`}
          </h2>
          {cards.length > 0 && (
            <LinkButton variant="ghost" to="/study?deck=own">
              <LayersIcon aria-hidden="true" />
              {t.material.studyOwn}
            </LinkButton>
          )}
        </div>
        {cards.length ? (
          <ul className="flex flex-col gap-2">
            {cards.map((c) => (
              <CardRow key={c.id} card={c}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-current hover:bg-current/10 hover:text-current dark:hover:bg-current/10"
                  aria-label={`${t.common.edit}: ${withArticle(c)}`}
                  onClick={() => setCard({ id: c.id, card: c })}
                >
                  <PencilIcon aria-hidden="true" />
                </Button>
                <Confirm
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-current hover:bg-current/10 hover:text-current dark:hover:bg-current/10"
                      aria-label={`${t.common.delete}: ${withArticle(c)}`}
                    >
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  }
                  title={t.material.deleteCard(withArticle(c))}
                  text={t.material.deleteCardText}
                  action={t.common.delete}
                  onConfirm={() =>
                    change({ type: "card-delete", id: c.id, at: Date.now() })
                  }
                />
              </CardRow>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{t.material.noCardsText}</p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.material.notes}</h2>
        {notes.length ? (
          <ul className="flex flex-col gap-3">
            {notes.map((n) => (
              <li
                key={n.id}
                className="rounded-2xl border bg-card py-3 pr-2 pl-4"
              >
                <div className="flex items-start">
                  <div className="min-w-0 flex-1 pt-1.5 wrap-break-word">
                    <h3 className="text-lg font-bold">{n.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {t.levels[n.level]}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${t.common.edit}: ${n.title}`}
                    onClick={() => setNote({ id: n.id, note: n })}
                  >
                    <PencilIcon aria-hidden="true" />
                  </Button>
                  <Confirm
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${t.common.delete}: ${n.title}`}
                      >
                        <Trash2Icon aria-hidden="true" />
                      </Button>
                    }
                    title={t.material.deleteCard(n.title)}
                    text={t.material.deleteNoteText}
                    action={t.common.delete}
                    onConfirm={() =>
                      change({ type: "note-delete", id: n.id, at: Date.now() })
                    }
                  />
                </div>
                <p className="mt-2 pr-2 wrap-break-word whitespace-pre-wrap">
                  {n.body}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{t.material.noNotesText}</p>
        )}
      </section>

      <Dialog
        open={!!card}
        onOpenChange={(open) => !open && setCard(undefined)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {card?.card ? t.form.editCard : t.form.newCard}
            </DialogTitle>
          </DialogHeader>
          {card && (
            <CardForm
              key={card.id}
              id={card.id}
              card={card.card}
              level={level}
              onCancel={() => setCard(undefined)}
              onSave={(value) => {
                change({ type: "card", id: value.id, value, at: Date.now() })
                setCard(undefined)
                notify(t.material.cardSaved)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!note}
        onOpenChange={(open) => !open && setNote(undefined)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {note?.note ? t.form.editNote : t.form.newNote}
            </DialogTitle>
          </DialogHeader>
          {note && (
            <NoteForm
              key={note.id}
              id={note.id}
              note={note.note}
              level={level}
              onCancel={() => setNote(undefined)}
              onSave={(value) => {
                change({ type: "note", id: value.id, value, at: Date.now() })
                setNote(undefined)
                notify(t.material.noteSaved)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function NoteForm(p: {
  id: string
  note?: Note
  level: Level
  onSave: (note: Note) => void
  onCancel: () => void
}) {
  const id = useId()
  const [title, setTitle] = useState(p.note?.title ?? "")
  const [body, setBody] = useState(p.note?.body ?? "")
  const [level, setLevel] = useState(p.note?.level ?? p.level)
  const [tried, setTried] = useState(false)
  const noTitle = tried && !title.trim()
  const noBody = tried && !body.trim()
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        if (title.trim() && body.trim())
          p.onSave({ id: p.id, level, title: title.trim(), body: body.trim() })
      }}
    >
      <FieldGroup>
        <Field data-invalid={noTitle}>
          <FieldLabel htmlFor={`${id}-title`}>
            {t.material.noteTitle}
          </FieldLabel>
          <Input
            id={`${id}-title`}
            maxLength={120}
            aria-invalid={noTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {noTitle && <FieldError>{t.form.needTitle}</FieldError>}
        </Field>
        <Field data-invalid={noBody}>
          <FieldLabel htmlFor={`${id}-body`}>{t.material.noteBody}</FieldLabel>
          <Textarea
            id={`${id}-body`}
            className="min-h-40"
            maxLength={5000}
            aria-invalid={noBody}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {noBody && <FieldError>{t.form.needBody}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-level`}>{t.common.level}</FieldLabel>
          <NativeSelect
            id={`${id}-level`}
            value={level}
            onChange={(e) => setLevel(e.target.value as Level)}
          >
            {LEVELS.map((l) => (
              <NativeSelectOption key={l} value={l}>
                {t.levels[l]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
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
