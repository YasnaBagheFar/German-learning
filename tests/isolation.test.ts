import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { createApp, type Options } from "../server/app.ts"
import { connectLocal, type Db } from "../server/db.ts"
import type { PhotoCard } from "../shared/photo.ts"
import type { LearnerState, Op } from "../shared/state.ts"

let db: Db
let app: ReturnType<typeof createApp>
const links: string[] = []
const photoCard: PhotoCard = {
  kind: "noun",
  word: "Leiter",
  articles: ["die"],
  plural: "die Leitern",
  meaning: "ladder",
}
const readPhotos = vi.fn(async () => [photoCard])

const make = (more: Partial<Options> = {}) =>
  createApp({
    db: async () => db,
    secure: false,
    appUrl: "https://app.test",
    sendEmail: async (_, link) => void links.push(link),
    readPhotos,
    address: () => "10.0.0.1",
    ...more,
  })

beforeAll(async () => {
  db = await connectLocal()
})
beforeEach(async () => {
  await db.query("delete from learners")
  await db.query("delete from rate_limits")
  await db.query("delete from login_tokens")
  links.length = 0
  app = make()
})

/** A browser with its own cookie jar. */
class Browser {
  cookie = ""
  async call(
    path: string,
    json?: unknown,
    headers: Record<string, string> = {}
  ) {
    const res = await app.request(`http://app.test/api${path}`, {
      method: json === undefined ? "GET" : "POST",
      headers: {
        ...(json !== undefined && { "Content-Type": "application/json" }),
        ...(this.cookie && { Cookie: this.cookie }),
        host: "app.test",
        ...headers,
      },
      body: json === undefined ? undefined : JSON.stringify(json),
    })
    const set = res.headers.get("set-cookie")
    if (set) this.cookie = set.split(";")[0]
    return { status: res.status, set, body: await res.json() }
  }
  state = async () => (await this.call("/state")).body.state as LearnerState
  sync = (...ops: Op[]) => this.call("/sync", { ops })
}
const visitor = async () => {
  const b = new Browser()
  await b.call("/state")
  return b
}
const mark = (id: string, known = true, at = Date.now()): Op => ({
  type: "mark",
  id,
  known,
  at,
})
const card = (id: string, word = "Leiter"): Op => ({
  type: "card",
  id,
  at: Date.now(),
  value: {
    id,
    level: "a2",
    topic: "My cards",
    kind: "noun",
    word,
    articles: ["die"],
    meaning: "ladder",
    own: true,
  },
})

async function signInWithEmail(b: Browser, email: string) {
  expect((await b.call("/auth/link", { email })).status).toBe(200)
  const token = links.at(-1)!.split("#")[1]
  expect((await b.call("/auth/check", { token })).body.email).toBe(email)
  expect((await b.call("/auth/confirm", { token })).status).toBe(200)
  return token
}

describe("every visitor is separate", () => {
  it("keeps marks across visits", async () => {
    const a = await visitor()
    await a.sync(mark("b1-die-umwelt"), mark("b1-der-strom", false))
    const marks = (await a.state()).marks
    expect(marks["b1-die-umwelt"].known).toBe(true)
    expect(marks["b1-der-strom"].known).toBe(false)
  })

  it("starts a second visitor at zero", async () => {
    const a = await visitor()
    await a.sync(mark("a1-der-mensch"), card("own-1"))
    const b = await visitor()
    const state = await b.state()
    expect(Object.values(state).every((x) => !Object.keys(x).length)).toBe(true)
  })

  it("keeps the same card and the same own-card ID apart", async () => {
    const [a, b] = [await visitor(), await visitor()]
    await a.sync(mark("a1-der-mensch", true), card("own-1", "Leiter"))
    await b.sync(mark("a1-der-mensch", false), card("own-1", "Schere"))
    expect((await a.state()).marks["a1-der-mensch"].known).toBe(true)
    expect((await b.state()).marks["a1-der-mensch"].known).toBe(false)
    expect((await a.state()).cards["own-1"].value.word).toBe("Leiter")
    expect((await b.state()).cards["own-1"].value.word).toBe("Schere")
  })

  it("limits reset, card deletion and account deletion to the caller", async () => {
    const [a, b] = [await visitor(), await visitor()]
    for (const x of [a, b]) await x.sync(mark("a1-der-mensch"), card("own-1"))
    await b.sync({ type: "card-delete", id: "own-1", at: Date.now() })
    await b.call("/reset", {})
    await b.call("/delete", {})
    const state = await a.state()
    expect(state.marks["a1-der-mensch"].known).toBe(true)
    expect(state.cards["own-1"]).toBeDefined()
    expect((await b.state()).marks).toEqual({})
  })

  it("reset clears progress but keeps own cards", async () => {
    const a = await visitor()
    await a.sync(mark("a1-der-mensch"), card("own-1"))
    await a.call("/reset", {})
    const state = await a.state()
    expect(state.marks).toEqual({})
    expect(state.cards["own-1"]).toBeDefined()
  })

  it("delete removes every row of the learner", async () => {
    const a = await visitor()
    await a.sync(mark("a1-der-mensch"), card("own-1"))
    await a.call("/delete", {})
    for (const t of ["learners", "card_marks", "custom_cards"])
      expect(await db.query(`select * from ${t}`)).toEqual([])
  })
})

describe("nobody can act as someone else", () => {
  it("ignores a learner ID sent by the client", async () => {
    const [a, b] = [await visitor(), await visitor()]
    await a.sync(mark("a1-der-mensch"))
    const id = a.cookie.split("=")[1].split(".")[0]
    await b.call("/sync", {
      learner_id: id,
      ops: [{ ...mark("a1-der-mensch", false), learner_id: id }],
    })
    await b.call("/reset", { learner_id: id })
    expect((await a.state()).marks["a1-der-mensch"].known).toBe(true)
  })

  it("rejects a cookie with a changed ID or signature", async () => {
    const [a, b] = [await visitor(), await visitor()]
    await a.sync(mark("a1-der-mensch"))
    const id = a.cookie.split("=")[1].split(".")[0]
    for (const forged of [
      `learner=${id}.${b.cookie.split(".")[1]}`,
      `learner=${id}.`,
      `learner=${id}`,
    ]) {
      const thief = new Browser()
      thief.cookie = forged
      expect((await thief.state()).marks).toEqual({})
    }
  })

  it("sends an httpOnly cookie, and Secure on HTTPS", async () => {
    app = make({ secure: true })
    const { set } = await new Browser().call("/state")
    expect(set).toMatch(/HttpOnly/)
    expect(set).toMatch(/Secure/)
    expect(set).toMatch(/SameSite=Lax/)
  })

  it("refuses changes from another site or without JSON", async () => {
    const a = await visitor()
    const foreign = { origin: "https://evil.test" }
    expect((await a.call("/reset", {}, foreign)).status).toBe(403)
    expect(
      (await a.call("/reset", {}, { "sec-fetch-site": "cross-site" })).status
    ).toBe(403)
    expect(
      (await a.call("/reset", {}, { "Content-Type": "text/plain" })).status
    ).toBe(403)
    expect(
      (await a.call("/reset", {}, { origin: "http://app.test" })).status
    ).toBe(200)
  })

  it("validates changes", async () => {
    const a = await visitor()
    for (const op of [
      { type: "mark", id: "x'; drop table learners", known: true, at: 1 },
      { type: "mark", id: "a1-x", known: "yes", at: 1 },
      { type: "unknown", id: "a1-x", at: 1 },
    ])
      expect((await a.call("/sync", { ops: [op] })).status).toBe(400)
  })
})

describe("syncing", () => {
  it("keeps the newest change, whatever the order", async () => {
    const a = await visitor()
    await a.sync(mark("a1-der-mensch", true, 2000))
    await a.sync(mark("a1-der-mensch", false, 1000))
    expect((await a.state()).marks["a1-der-mensch"].known).toBe(true)
  })

  it("limits a clock that runs ahead", async () => {
    const a = await visitor()
    await a.sync(mark("a1-der-mensch", true, Date.now() + 1e9))
    expect((await a.state()).marks["a1-der-mensch"].at).toBeLessThanOrEqual(
      Date.now()
    )
  })
})

describe("sign-in", () => {
  it("merges anonymous progress into the account", async () => {
    const phone = await visitor()
    await phone.sync(mark("a1-der-mensch", true, 1000), card("own-1"))
    await signInWithEmail(phone, "a@example.com")
    expect((await phone.state()).marks["a1-der-mensch"].known).toBe(true)

    const laptop = await visitor()
    await laptop.sync(
      mark("a1-der-mensch", false, 2000),
      mark("a1-die-frau", true, 2000)
    )
    await signInWithEmail(laptop, "a@example.com")
    for (const x of [phone, laptop]) {
      const state = await x.state()
      expect(state.marks["a1-der-mensch"].known).toBe(false) // newer wins
      expect(state.marks["a1-die-frau"].known).toBe(true)
      expect(state.cards["own-1"]).toBeDefined()
    }
    expect(await db.query("select * from learners")).toHaveLength(1)
  })

  it("does not mix two accounts on one browser", async () => {
    const x = await visitor()
    await x.sync(mark("a1-der-mensch"))
    await signInWithEmail(x, "a@example.com")
    await signInWithEmail(x, "b@example.com")
    expect((await x.state()).marks).toEqual({})
    await signInWithEmail(x, "a@example.com")
    expect((await x.state()).marks["a1-der-mensch"]).toBeDefined()
  })

  it("starts fresh after signing out", async () => {
    const x = await visitor()
    await x.sync(mark("a1-der-mensch"))
    await signInWithEmail(x, "a@example.com")
    await x.call("/auth/signout", {})
    expect((await x.state()).marks).toEqual({})
    expect((await x.call("/state")).body.email).toBeNull()
  })

  it("uses a link once and never stores it readable", async () => {
    const x = await visitor()
    const token = await signInWithEmail(x, "a@example.com")
    expect((await x.call("/auth/confirm", { token })).status).toBe(400)
    await x.call("/auth/link", { email: "a@example.com" })
    const [row] = await db.query("select * from login_tokens")
    expect(JSON.stringify(row)).not.toContain(links.at(-1)!.split("#")[1])
  })

  it("refuses an expired link and too many emails", async () => {
    const x = await visitor()
    await x.call("/auth/link", { email: "a@example.com" })
    await db.query("update login_tokens set expires_at = 1")
    const token = links.at(-1)!.split("#")[1]
    expect((await x.call("/auth/confirm", { token })).status).toBe(400)
    for (let i = 0; i < 4; i++)
      await x.call("/auth/link", { email: "a@example.com" })
    expect(
      (await x.call("/auth/link", { email: "a@example.com" })).status
    ).toBe(429)
  })
})

describe("cards from a photo", () => {
  const images = [{ type: "image/jpeg", data: "aGFsbG8=" }]

  it("returns cards and saves nothing", async () => {
    const a = await visitor()
    const { body } = await a.call("/photo", { images })
    expect(body.cards).toEqual([photoCard])
    expect((await a.state()).cards).toEqual({})
    expect(await db.query("select * from custom_cards")).toEqual([])
  })

  it("limits the photos per learner and in total", async () => {
    app = make({ photosPerDay: { learner: 1, address: 99, everyone: 2 } })
    const [a, b, c] = [await visitor(), await visitor(), await visitor()]
    expect((await a.call("/photo", { images })).status).toBe(200)
    expect((await a.call("/photo", { images })).status).toBe(429)
    expect((await b.call("/photo", { images })).status).toBe(200)
    expect((await c.call("/photo", { images })).status).toBe(429)
  })

  it("refuses more than four photos and other files", async () => {
    const a = await visitor()
    expect(
      (await a.call("/photo", { images: Array(5).fill(images[0]) })).status
    ).toBe(400)
    expect(
      (
        await a.call("/photo", {
          images: [{ type: "image/svg+xml", data: "aGk=" }],
        })
      ).status
    ).toBe(400)
  })

  it("is off without an API key", async () => {
    app = make({ readPhotos: undefined })
    const a = await visitor()
    expect((await a.call("/features")).body.photo).toBe(false)
    expect((await a.call("/photo", { images })).status).toBe(404)
  })
})

it("says so when there is no database", async () => {
  app = make({ db: null })
  const a = new Browser()
  expect((await a.call("/state")).status).toBe(503)
  expect((await a.call("/features")).body).toEqual({
    database: false,
    photo: false,
    email: false,
  })
})
