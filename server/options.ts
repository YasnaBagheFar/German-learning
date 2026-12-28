import type { Context } from "hono"
import type { Options } from "./app.ts"
import { connectPostgres } from "./db.ts"
import { photoReader } from "./photo.ts"

/** Reads the settings from the environment. See .env.example. */
export function optionsFromEnv(
  env: NodeJS.ProcessEnv,
  address: (c: Context) => string
): Options {
  const url = env.DATABASE_URL || env.POSTGRES_URL
  const appUrl = (
    env.APP_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL &&
      `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  )?.replace(/\/+$/, "")
  const number = (value: string | undefined, fallback: number) =>
    value && Number.isFinite(Number(value)) ? Number(value) : fallback
  return {
    db: url ? () => connectPostgres(url) : null,
    secret: env.SESSION_SECRET || undefined,
    appUrl,
    secure: env.NODE_ENV === "production" && !appUrl?.startsWith("http:"),
    sendEmail:
      env.RESEND_API_KEY && env.EMAIL_FROM
        ? resend(env.RESEND_API_KEY, env.EMAIL_FROM)
        : undefined,
    readPhotos: env.ANTHROPIC_API_KEY
      ? photoReader(env.ANTHROPIC_API_KEY, env.PHOTO_MODEL || "claude-opus-5-6")
      : undefined,
    photosPerDay: {
      learner: number(env.PHOTO_LIMIT_PER_LEARNER, 10),
      address: number(env.PHOTO_LIMIT_PER_LEARNER, 10) * 2,
      everyone: number(env.PHOTO_LIMIT_TOTAL, 200),
    },
    address,
  }
}

const resend =
  (key: string, from: string) => async (to: string, link: string) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        subject: "Your sign-in link for German Study Set",
        text: `Open this link to sign in:\n\n${link}\n\nIt works once, for 20 minutes. If you didn't ask for it, you can ignore this email.`,
      }),
    })
    if (!response.ok)
      throw new Error(`email: ${response.status} ${await response.text()}`)
  }
