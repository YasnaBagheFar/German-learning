import { LinkButton } from "@/components/app/link-button.tsx"
import { useState } from "react"
import {
  LoadFailed,
  Loading,
  Notice,
  Spinner,
} from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n/en.ts"
import { useLoaded } from "@/lib/content.ts"
import { api, ApiError, confirmSignIn } from "@/lib/store.ts"

const check = async (token: string): Promise<{ email: string | null }> => {
  try {
    return await api<{ email: string }>("/auth/check", { token })
  } catch (error) {
    if (error instanceof ApiError && error.status === 400)
      return { email: null }
    throw error
  }
}

/** Opened from the email. The token is after the #, out of server logs. */
export default function SignInPage() {
  const [token] = useState(() => location.hash.slice(1))
  const { data, failed, retry } = useLoaded(token, check)
  const [step, setStep] = useState<"ask" | "busy" | "done" | "expired">("ask")
  const [error, setError] = useState("")

  const toSettings = (
    <LinkButton to="/settings" replace>
      {t.signin.toSettings}
    </LinkButton>
  )
  if (step === "done")
    return (
      <Notice title={t.signin.done}>
        <LinkButton to="/" replace>
          {t.common.toHome}
        </LinkButton>
      </Notice>
    )
  if (failed) return <LoadFailed retry={retry} />
  if (!data) return <Loading />
  if (!data.email || step === "expired")
    return (
      <Notice title={t.signin.expired} text={t.signin.expiredText}>
        {toSettings}
      </Notice>
    )
  return (
    <Notice title={t.signin.confirm(data.email)} text={t.signin.confirmText}>
      <Button
        disabled={step === "busy"}
        onClick={async () => {
          setStep("busy")
          setError("")
          try {
            await confirmSignIn(token)
            setStep("done")
          } catch (e) {
            if (e instanceof ApiError && e.message === "link_expired")
              return setStep("expired")
            setStep("ask")
            setError(
              e instanceof ApiError && e.message === "offline"
                ? t.settings.offline
                : t.settings.failed
            )
          }
        }}
      >
        {step === "busy" && <Spinner />}
        {t.signin.button}
      </Button>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </Notice>
  )
}
