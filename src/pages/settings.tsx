import { useState, type FormEvent, type ReactNode } from "react"
import { Confirm } from "@/components/app/confirm.tsx"
import { PageTitle } from "@/components/app/layout.tsx"
import { Segments } from "@/components/app/level-picker.tsx"
import { Spinner } from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { t } from "@/i18n/en.ts"
import { notify } from "@/lib/notify.ts"
import { exportCsv, exportJson } from "@/lib/export.ts"
import {
  api,
  ApiError,
  deleteEverything,
  resetProgress,
  signOut,
  useStore,
} from "@/lib/store.ts"
import { setTheme, useTheme, type Theme } from "@/lib/theme.ts"

const Section = (p: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3 border-t pt-5">
    <h2 className="text-xl font-bold">{p.title}</h2>
    {p.children}
  </section>
)

/** Runs something on the server. Returns a message when it did not work. */
const attempt = async (run: () => Promise<void>, done: string) => {
  try {
    await run()
    notify(done)
  } catch (error) {
    const offline = error instanceof ApiError && error.message === "offline"
    return offline ? t.settings.offline : t.settings.failed
  }
}

export default function SettingsPage() {
  const { email, features, sync } = useStore()
  const theme = useTheme()
  const [failure, setFailure] = useState("")
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageTitle>{t.settings.title}</PageTitle>
      <div className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">{t.settings.theme}</h2>
        <Segments<Theme>
          label={t.settings.theme}
          value={theme}
          options={(["system", "light", "dark"] as const).map((value) => ({
            value,
            label: t.settings.themes[value],
          }))}
          onChange={setTheme}
        />
      </div>

      <Section title={t.settings.account}>
        {email ? (
          <>
            <p>{t.settings.signedIn(email)}</p>
            <Button
              variant="outline"
              className="self-start"
              onClick={async () =>
                setFailure((await attempt(signOut, t.settings.signedOut)) ?? "")
              }
            >
              {t.settings.signOut}
            </Button>
            {failure && (
              <p role="alert" className="text-destructive">
                {failure}
              </p>
            )}
          </>
        ) : features.email ? (
          <SignInForm />
        ) : (
          <p>{t.settings.accountOff}</p>
        )}
        <p className="text-muted-foreground">{t.settings.sync[sync]}</p>
      </Section>

      <Section title={t.settings.data}>
        <p>{t.settings.exportText}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportJson}>
            {t.settings.exportJson}
          </Button>
          <Button variant="outline" onClick={() => void exportCsv()}>
            {t.settings.exportCsv}
          </Button>
        </div>
      </Section>

      <Section title={t.settings.reset}>
        <p>{t.settings.resetText}</p>
        <Confirm
          trigger={
            <Button variant="outline" className="self-start">
              {t.settings.reset}
            </Button>
          }
          title={t.settings.resetTitle}
          text={t.settings.resetText}
          action={t.settings.reset}
          onConfirm={() => attempt(resetProgress, t.settings.resetDone)}
        />
      </Section>

      <Section title={t.settings.delete}>
        <p>{t.settings.deleteText}</p>
        <Confirm
          trigger={
            <Button variant="destructive" className="self-start">
              {t.settings.delete}
            </Button>
          }
          title={t.settings.deleteTitle}
          text={t.settings.deleteText}
          action={t.settings.delete}
          onConfirm={() => attempt(deleteEverything, t.settings.deleteDone)}
        />
      </Section>
    </div>
  )
}

function SignInForm() {
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [sent, setSent] = useState("")
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const address = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(address)) return setError(t.settings.badEmail)
    setBusy(true)
    setError("")
    try {
      await api("/auth/link", { email: address })
      setSent(address)
    } catch (e) {
      const code = e instanceof ApiError ? e.message : ""
      setError(
        code === "offline"
          ? t.settings.offline
          : code.startsWith("limit")
            ? t.settings.limit
            : code === "invalid"
              ? t.settings.badEmail
              : t.settings.emailFailed
      )
    }
    setBusy(false)
  }
  if (sent)
    return (
      <p role="status" className="font-medium">
        {t.settings.linkSent(sent)}
      </p>
    )
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => void submit(e)}
    >
      <p>{t.settings.accountText}</p>
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor="email">{t.settings.email}</FieldLabel>
        <div className="flex flex-wrap gap-2">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="min-w-52 flex-1"
            maxLength={200}
            aria-invalid={!!error}
            aria-describedby={error ? "email-error" : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" disabled={busy}>
            {busy && <Spinner />}
            {t.settings.sendLink}
          </Button>
        </div>
        {error && <FieldError id="email-error">{error}</FieldError>}
      </Field>
    </form>
  )
}
