import { createHash } from "node:crypto"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"
import { devApi } from "./server/dev.ts"

const here = import.meta.dirname

/** Tells the service worker which files belong to this version of the app. */
const serviceWorker = (): Plugin => ({
  name: "service-worker",
  apply: "build",
  closeBundle() {
    const dist = resolve(here, "dist")
    const files = readdirSync(resolve(dist, "assets"))
      // Only the font file with the German and English letters.
      .filter((f) => /\.(js|css)$/.test(f) || /-latin-(?!ext).*woff2$/.test(f))
      .map((f) => `/assets/${f}`)
    const version = createHash("sha256")
      .update(readFileSync(resolve(dist, "index.html")))
      .update(files.join())
      .digest("hex")
      .slice(0, 12)
    const path = resolve(dist, "sw.js")
    writeFileSync(
      path,
      readFileSync(path, "utf8")
        .replace("__VERSION__", version)
        .replace('["__FILES__"]', JSON.stringify(files))
    )
  },
})

/** Link previews need the full public address of the picture. */
const linkPreview = (address?: string): Plugin => ({
  name: "link-preview",
  transformIndexHtml: () =>
    address
      ? [
          {
            tag: "meta",
            attrs: { property: "og:image", content: `${address}/preview.png` },
          },
          {
            tag: "meta",
            attrs: { name: "twitter:card", content: "summary_large_image" },
          },
        ]
      : [],
})

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, here, ""), ...process.env }
  const address =
    env.APP_URL?.replace(/\/+$/, "") ||
    (env.VERCEL_PROJECT_PRODUCTION_URL &&
      `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  return {
    plugins: [
      react(),
      tailwindcss(),
      devApi(env),
      serviceWorker(),
      linkPreview(address),
    ],
    resolve: {
      alias: {
        "@": resolve(here, "src"),
        "@shared": resolve(here, "shared"),
        "@content": resolve(here, "content"),
      },
    },
  }
})
