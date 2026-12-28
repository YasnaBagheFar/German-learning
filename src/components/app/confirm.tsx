import { useState, type ReactElement } from "react"
import { Spinner } from "@/components/app/states.tsx"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n/en.ts"

/** Asks before something is lost. `onConfirm` returns a message if it failed. */
export function Confirm(p: {
  trigger: ReactElement
  title: string
  text: string
  action: string
  cancel?: string
  onConfirm: () => void | Promise<string | void>
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState("")
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setFailure("")
      }}
    >
      <AlertDialogTrigger render={p.trigger} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{p.title}</AlertDialogTitle>
          <AlertDialogDescription>{p.text}</AlertDialogDescription>
        </AlertDialogHeader>
        {failure && (
          <p role="alert" className="text-destructive">
            {failure}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{p.cancel ?? t.common.cancel}</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const message = await p.onConfirm()
              setBusy(false)
              if (message) setFailure(message)
              else setOpen(false)
            }}
          >
            {busy && <Spinner />}
            {p.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
