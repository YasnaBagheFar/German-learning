import type { ReactNode } from "react"
import { LoaderCircleIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { t } from "@/i18n/en.ts"

export const Spinner = () => (
  <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
)

export const Loading = () => (
  <div
    role="status"
    className="flex min-h-96 items-center justify-center text-muted-foreground [&_svg]:size-7"
  >
    <Spinner />
    <span className="sr-only">{t.common.loading}</span>
  </div>
)

/** Tells what is missing or done, and offers the next step. */
export const Notice = (p: {
  title: string
  text?: string
  children?: ReactNode
}) => (
  <Empty className="min-h-80">
    <EmptyHeader>
      <EmptyTitle className="text-xl" role="heading" aria-level={2}>
        {p.title}
      </EmptyTitle>
      {p.text && (
        <EmptyDescription className="text-base">{p.text}</EmptyDescription>
      )}
    </EmptyHeader>
    {p.children && <EmptyContent>{p.children}</EmptyContent>}
  </Empty>
)

export const LoadFailed = ({ retry }: { retry: () => void }) => (
  <Notice title={t.common.loadFailed} text={t.common.loadFailedHint}>
    <Button onClick={retry}>{t.common.retry}</Button>
  </Notice>
)
