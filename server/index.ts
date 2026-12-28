// A plain Node server: the built app from /dist and the API, on one port.
import { resolve } from "node:path"
import { serve } from "@hono/node-server"
import { getConnInfo } from "@hono/node-server/conninfo"
import { serveStatic } from "@hono/node-server/serve-static"
import { Hono } from "hono"
import { compress } from "hono/compress"
import { createApp } from "./app.ts"
import { FOREVER, SECURITY_HEADERS } from "./headers.ts"
import { optionsFromEnv } from "./options.ts"

const { env } = process
const api = createApp(
  optionsFromEnv({ ...env, NODE_ENV: "production" }, (c) => {
    const proxy = env.TRUST_PROXY && c.req.header("x-forwarded-for")
    if (proxy) return proxy.split(",").at(-1)!.trim()
    return getConnInfo(c).remote.address ?? "unknown"
  })
)

const root = resolve(import.meta.dirname, "../dist")
const server = new Hono()
server.use(async (c, next) => {
  await next()
  for (const [name, value] of Object.entries(SECURITY_HEADERS))
    c.header(name, value)
})
server.route("/", api)
server.all("/api/*", (c) => c.json({ error: "not_found" }, 404))
server.use(compress())
server.use(async (c, next) => {
  await next()
  const forever = /^\/(assets|audio)\//.test(c.req.path) && c.res.ok
  c.header("Cache-Control", forever ? FOREVER : "no-cache")
})
server.use(serveStatic({ root }))
// Every other address is a page of the app. A missing file is an error.
const page = serveStatic({ root, path: "index.html" })
server.get("*", async (c, next) => {
  const isFile = /\.\w+$/.test(c.req.path)
  return (!isFile && (await page(c, next))) || c.notFound()
})

const port = Number(env.PORT) || 3000
serve({ fetch: server.fetch, port }, () =>
  console.log(`German Study Set: http://localhost:${port}`)
)
if (!env.DATABASE_URL && !env.POSTGRES_URL)
  console.log("No DATABASE_URL: progress is saved only in the browser.")
