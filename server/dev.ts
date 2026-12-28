// The API inside `npm run dev`, with a small database in the folder .data.
import { getRequestListener } from "@hono/node-server"
import type { Plugin } from "vite"
import { createApp } from "./app.ts"
import { connectLocal } from "./db.ts"
import { optionsFromEnv } from "./options.ts"

export const devApi = (env: NodeJS.ProcessEnv): Plugin => ({
  name: "api",
  apply: "serve",
  configureServer(vite) {
    const options = optionsFromEnv(
      { ...env, NODE_ENV: "development" },
      () => "local"
    )
    const app = createApp({
      ...options,
      db: options.db ?? (() => connectLocal(".data")),
      appUrl: options.appUrl ?? "http://localhost:5173",
      // Without a mail service, the sign-in link is printed here.
      sendEmail:
        options.sendEmail ??
        (async (to, link) =>
          console.log(`\nSign-in link for ${to}:\n${link}\n`)),
    })
    const listener = getRequestListener(app.fetch)
    vite.middlewares.use((req, res, next) =>
      req.url?.startsWith("/api/") ? void listener(req, res) : next()
    )
  },
})
