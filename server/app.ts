import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto"
import { Hono, type Context } from "hono"
import { bodyLimit } from "hono/body-limit"
import { getCookie, setCookie } from "hono/cookie"
import { z } from "zod/mini"
import { MAX_PHOTO_BYTES, MAX_PHOTOS } from "../shared/photo.ts"
import type { Features, StateResponse } from "../shared/state.ts"
import type { Db } from "./db.ts"
import {
  applyOps,
  deleteLearner,
  emailOf,
  LimitError,
  loadState,
  resetProgress,
  signIn,
} from "./learner.ts"
import type { ReadPhotos } from "./photo.ts"
import { opSchema } from "./schemas.ts"

export type Options = {
  /** Called once, on the first request that needs it. null: no database. */
  db: (() => Promise<Db>) | null
  secret?: string
  /** The public address, for links in emails. Never taken from the request. */
  appUrl?: string
  /** true on HTTPS: the cookie is then never sent over plain HTTP. */
  secure: boolean
  sendEmail?: (to: string, link: string) => Promise<void>
  readPhotos?: ReadPhotos
  photosPerDay?: { learner: number; address: number; everyone: number }
  /** The visitor's IP address, only used as a hashed rate-limit key. */
  address: (c: Context) => string
}

const COOKIE = "learner"
// Browsers keep cookies for at most 400 days. It is renewed on every visit.
const COOKIE_AGE = 400 * 24 * 60 * 60
const LINK_AGE = 20 * 60 * 1000
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const b64 = z.string().check(z.regex(/^[A-Za-z0-9+/]+={0,2}$/))
const body = {
  ops: z.object({ ops: z.array(opSchema).check(z.maxLength(200)) }),
  email: z.object({
    email: z.email().check(z.maxLength(200)),
  }),
  token: z.object({ token: z.string().check(z.regex(/^[\w-]{43}$/)) }),
  photos: z.object({
    images: z
      .array(
        z.object({
          type: z.enum(["image/jpeg", "image/png", "image/webp"]),
          data: b64,
        })
      )
      .check(z.minLength(1), z.maxLength(MAX_PHOTOS)),
  }),
}

class Refused extends Error {
  status: 400 | 404 | 413 | 429 | 502 | 503
  constructor(status: Refused["status"], code: string) {
    super(code)
    this.status = status
  }
}

const sha = (s: string) => createHash("sha256").update(s).digest("base64url")

export function createApp(options: Options) {
  let ready: Promise<{ db: Db; secret: string }> | undefined

  /** Opens the database once. After a failure, the next request tries again. */
  const open = () => {
    if (!options.db) throw new Refused(503, "no_database")
    ready ??= options.db().then(async (db) => {
      if (options.secret) return { db, secret: options.secret }
      await db.query(
        "insert into app_config (key, value) values ('session_secret', $1) on conflict do nothing",
        [randomBytes(32).toString("base64url")]
      )
      const [row] = await db.query(
        "select value from app_config where key = 'session_secret'"
      )
      return { db, secret: row.value as string }
    })
    ready.catch(() => (ready = undefined))
    return ready
  }

  const sign = (id: string, secret: string) =>
    createHmac("sha256", secret).update(`learner:${id}`).digest("base64url")

  const remember = (c: Context, id: string, secret: string) =>
    setCookie(c, COOKIE, `${id}.${sign(id, secret)}`, {
      httpOnly: true,
      secure: options.secure,
      sameSite: "Lax",
      path: "/",
      maxAge: COOKIE_AGE,
    })

  /**
   * The learner in the signed cookie. A visitor without a valid cookie gets a
   * new learner. This is the only place that decides who is asking.
   */
  const learnerOf = async (c: Context) => {
    const { db, secret } = await open()
    const [id, mac] = (getCookie(c, COOKIE) ?? "").split(".")
    const right = Buffer.from(sign(id ?? "", secret))
    const given = Buffer.from(mac ?? "")
    const valid = right.length === given.length && timingSafeEqual(right, given)
    const learner = valid ? id : crypto.randomUUID()
    return { db, secret, learner }
  }

  /** Counts a hit and refuses when there are too many in the time window. */
  const limit = async (
    db: Db,
    secret: string,
    name: string,
    who: string,
    max: number,
    window: number
  ) => {
    const key = createHmac("sha256", secret)
      .update(`${name}:${who}`)
      .digest("base64url")
    const start = Math.floor(Date.now() / window) * window
    const [row] = await db.query(
      `insert into rate_limits (key, window_start, hits) values ($1, $2, 1)
       on conflict (key, window_start) do update set hits = rate_limits.hits + 1
       returning hits`,
      [key, start]
    )
    if (Math.random() < 0.02)
      await db.query("delete from rate_limits where window_start < $1", [
        Date.now() - 2 * DAY,
      ])
    if (Number(row.hits) > max) throw new Refused(429, `limit_${name}`)
  }

  const parse = async <T extends z.ZodMiniType>(c: Context, schema: T) => {
    const json = await c.req.json().catch(() => null)
    const result = schema.safeParse(json)
    if (!result.success) throw new Refused(400, "invalid")
    return result.data as z.infer<T>
  }

  const app = new Hono().basePath("/api")

  app.onError((error, c) => {
    if (error instanceof Refused)
      return c.json({ error: error.message }, error.status)
    if (error instanceof LimitError) return c.json({ error: "full" }, 413)
    console.error(error)
    return c.json({ error: "server" }, 500)
  })
  app.notFound((c) => c.json({ error: "not_found" }, 404))

  app.use(async (c, next) => {
    await next()
    c.header("Cache-Control", "no-store")
    c.header("X-Content-Type-Options", "nosniff")
  })

  // Changes only come from our own pages: another site can neither send JSON
  // here without a CORS check nor hide its Origin.
  app.use(async (c, next) => {
    if (c.req.method === "GET") return next()
    const origin = c.req.header("origin")
    const site = c.req.header("sec-fetch-site")
    const host = c.req.header("x-forwarded-host") ?? c.req.header("host")
    const foreign =
      (site && site !== "same-origin") ||
      (origin && (!URL.canParse(origin) || new URL(origin).host !== host))
    if (
      foreign ||
      !c.req.header("content-type")?.startsWith("application/json")
    )
      return c.json({ error: "forbidden" }, 403)
    return next()
  })

  const small = bodyLimit({
    maxSize: 1_000_000,
    onError: (c) => c.json({ error: "too_large" }, 413),
  })

  app.get("/features", (c) =>
    c.json<Features>({
      database: !!options.db,
      photo: !!options.db && !!options.readPhotos,
      email: !!options.db && !!options.sendEmail && !!options.appUrl,
    })
  )

  app.get("/state", async (c) => {
    const { db, secret, learner } = await learnerOf(c)
    remember(c, learner, secret)
    return c.json<StateResponse>({
      state: await loadState(db.query, learner),
      email: await emailOf(db.query, learner),
    })
  })

  app.post("/sync", small, async (c) => {
    const { db, secret, learner } = await learnerOf(c)
    const { ops } = await parse(c, body.ops)
    await limit(db, secret, "sync", learner, 120, MINUTE)
    await limit(db, secret, "sync_address", options.address(c), 600, MINUTE)
    await applyOps(db, learner, ops)
    remember(c, learner, secret)
    return c.json({ ok: true })
  })

  app.post("/reset", small, async (c) => {
    const { db, learner } = await learnerOf(c)
    await resetProgress(db, learner)
    return c.json({ ok: true })
  })

  app.post("/delete", small, async (c) => {
    const { db, secret, learner } = await learnerOf(c)
    await deleteLearner(db, learner)
    remember(c, crypto.randomUUID(), secret)
    return c.json({ ok: true })
  })

  // ------------------------------------------------------------ Sign-in links

  app.post("/auth/link", small, async (c) => {
    if (!options.sendEmail || !options.appUrl) throw new Refused(404, "off")
    const { db, secret, learner } = await learnerOf(c)
    const email = (await parse(c, body.email)).email.toLowerCase()
    await limit(db, secret, "email", email, 5, 60 * MINUTE)
    await limit(
      db,
      secret,
      "email_address",
      options.address(c),
      20,
      60 * MINUTE
    )
    const token = randomBytes(32).toString("base64url")
    await db.query("delete from login_tokens where expires_at < $1", [
      Date.now(),
    ])
    await db.query(
      "insert into login_tokens (token_hash, email, expires_at) values ($1, $2, $3)",
      [sha(token), email, Date.now() + LINK_AGE]
    )
    remember(c, learner, secret)
    try {
      // After the #, so the token never reaches a server log.
      await options.sendEmail(email, `${options.appUrl}/signin#${token}`)
    } catch (error) {
      console.error(error)
      throw new Refused(502, "email_failed")
    }
    return c.json({ ok: true })
  })

  // Shows which account a link opens. The visitor then confirms it, so a link
  // scanner in a mailbox cannot use the link up.
  app.post("/auth/check", small, async (c) => {
    const { db, secret } = await learnerOf(c)
    await limit(db, secret, "token", options.address(c), 60, 60 * MINUTE)
    const { token } = await parse(c, body.token)
    const [row] = await db.query(
      "select email from login_tokens where token_hash = $1 and expires_at > $2",
      [sha(token), Date.now()]
    )
    if (!row) throw new Refused(400, "link_expired")
    return c.json({ email: row.email })
  })

  app.post("/auth/confirm", small, async (c) => {
    const { db, secret, learner } = await learnerOf(c)
    await limit(db, secret, "token", options.address(c), 60, 60 * MINUTE)
    const { token } = await parse(c, body.token)
    const [row] = await db.query(
      "delete from login_tokens where token_hash = $1 and expires_at > $2 returning email",
      [sha(token), Date.now()]
    )
    if (!row) throw new Refused(400, "link_expired")
    remember(c, await signIn(db, learner, row.email as string), secret)
    return c.json({ ok: true })
  })

  app.post("/auth/signout", small, async (c) => {
    const { secret } = await learnerOf(c)
    remember(c, crypto.randomUUID(), secret)
    return c.json({ ok: true })
  })

  // ------------------------------------------------------- Cards from a photo

  app.post(
    "/photo",
    bodyLimit({
      maxSize: Math.ceil(MAX_PHOTO_BYTES * 1.4),
      onError: (c) => c.json({ error: "too_large" }, 413),
    }),
    async (c) => {
      if (!options.readPhotos) throw new Refused(404, "off")
      const { db, secret, learner } = await learnerOf(c)
      const { images } = await parse(c, body.photos)
      const max = options.photosPerDay ?? {
        learner: 10,
        address: 20,
        everyone: 200,
      }
      await limit(db, secret, "photo", learner, max.learner, DAY)
      await limit(
        db,
        secret,
        "photo_address",
        options.address(c),
        max.address,
        DAY
      )
      await limit(db, secret, "photo_everyone", "all", max.everyone, DAY)
      remember(c, learner, secret)
      try {
        // Nothing is saved here. The learner chooses the cards first.
        return c.json({ cards: await options.readPhotos(images) })
      } catch (error) {
        console.error(error instanceof Error ? error.message : error)
        throw new Refused(502, "photo_failed")
      }
    }
  )

  return app
}
