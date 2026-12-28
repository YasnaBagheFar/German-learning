import { lazy, Suspense, useEffect, type ReactNode } from "react"
import { Link, NavLink, useLocation } from "react-router"
import {
  BookOpenIcon,
  ClipboardCheckIcon,
  HouseIcon,
  InfoIcon,
  LayersIcon,
  NotebookPenIcon,
  SettingsIcon,
} from "lucide-react"
import { SoundNotice } from "@/components/app/sound.tsx"
import { t } from "@/i18n/en.ts"
import { useMessages } from "@/lib/notify.ts"
import { useStore } from "@/lib/store.ts"
import { cn } from "@/lib/utils.ts"

const Messages = lazy(() => import("@/components/app/messages.tsx"))

const TABS = [
  { to: "/", label: t.nav.home, icon: HouseIcon },
  { to: "/study", label: t.nav.study, icon: LayersIcon },
  { to: "/grammar", label: t.nav.grammar, icon: BookOpenIcon },
  { to: "/exam", label: t.nav.exam, icon: ClipboardCheckIcon },
  {
    to: "/material",
    label: t.nav.material,
    short: t.nav.materialShort,
    icon: NotebookPenIcon,
  },
]

const focus =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring rounded-lg"

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { sync } = useStore()
  const messages = useMessages()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t.nav.skip}
      </a>
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12">
        <header className="flex items-center justify-between gap-6 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
          <Link
            to="/"
            className={cn("flex h-11 items-center font-bold", focus)}
          >
            {t.name}
          </Link>
          <nav
            aria-label={t.nav.label}
            className={cn(
              // Phones: a bar at the thumb. Larger screens: a row on top.
              "fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background px-1 pb-[env(safe-area-inset-bottom)]",
              "md:static md:flex md:flex-1 md:gap-1 md:border-0 md:p-0"
            )}
          >
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === "/"}
                aria-label={tab.label}
                className={cn(
                  "group flex h-16 flex-col items-center justify-center gap-1 text-sm font-medium text-muted-foreground aria-[current=page]:text-foreground",
                  "md:h-11 md:px-3 md:text-base md:aria-[current=page]:bg-secondary",
                  focus
                )}
              >
                <span className="flex h-7 w-14 items-center justify-center rounded-full group-aria-[current=page]:bg-primary group-aria-[current=page]:text-primary-foreground md:hidden">
                  <tab.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="md:hidden">{tab.short ?? tab.label}</span>
                <span className="hidden md:inline">{tab.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="-mr-2 flex">
            {[
              { to: "/about", label: t.nav.about, icon: InfoIcon },
              { to: "/settings", label: t.nav.settings, icon: SettingsIcon },
            ].map((x) => (
              <NavLink
                key={x.to}
                to={x.to}
                aria-label={x.label}
                title={x.label}
                className={cn(
                  "flex size-11 items-center justify-center text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground",
                  focus
                )}
              >
                <x.icon className="size-5" aria-hidden="true" />
              </NavLink>
            ))}
          </div>
        </header>
        {(sync === "local" || sync === "waiting") && (
          <p role="status" className="py-2 text-sm text-muted-foreground">
            {sync === "local" ? t.common.noDatabase : t.common.offline}
          </p>
        )}
        <main id="main" tabIndex={-1} className="flex-1 pt-2 outline-none">
          {children}
        </main>
      </div>
      <SoundNotice />
      <Suspense>{messages && <Messages />}</Suspense>
    </>
  )
}

export function PageTitle({ children }: { children: string }) {
  useEffect(() => {
    document.title = `${children} | ${t.name}`
  }, [children])
  return (
    <h1 className="py-2 text-2xl font-bold tracking-tight md:text-3xl">
      {children}
    </h1>
  )
}
