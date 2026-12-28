import { LinkButton } from "@/components/app/link-button.tsx"
import { Notice } from "@/components/app/states.tsx"
import { t } from "@/i18n/en.ts"

export default function NotFoundPage() {
  return (
    <Notice title={t.common.notFound}>
      <LinkButton to="/">{t.common.toHome}</LinkButton>
    </Notice>
  )
}
