// The API as one Vercel function. scripts/build-vercel.ts packs it.
import { getRequestListener } from "@hono/node-server"
import { createApp } from "./app.ts"
import { optionsFromEnv } from "./options.ts"

const app = createApp(
  optionsFromEnv(
    { ...process.env, NODE_ENV: "production" },
    (c) =>
      // Vercel sets this header itself, so visitors cannot fake it.
      c.req.header("x-real-ip") ?? "unknown"
  )
)

export default getRequestListener(app.fetch)
