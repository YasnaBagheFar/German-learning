// Packs /dist and the API into /.vercel/output, the folder Vercel publishes.
// Format: https://vercel.com/docs/build-output-api
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { build } from "esbuild"
import { FOREVER, SECURITY_HEADERS } from "../server/headers.ts"

const root = resolve(import.meta.dirname, "..")
const out = resolve(root, ".vercel/output")
const api = resolve(out, "functions/api.func")
const json = (path: string, data: unknown) =>
  writeFileSync(path, JSON.stringify(data, null, 2))

rmSync(out, { recursive: true, force: true })
mkdirSync(api, { recursive: true })
cpSync(resolve(root, "dist"), resolve(out, "static"), { recursive: true })

await build({
  entryPoints: [resolve(root, "server/vercel.ts")],
  outfile: resolve(api, "index.mjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  // pg asks for "pg-native" only if it is there. The local database stays out.
  external: ["pg-native", "@electric-sql/pglite"],
  banner: {
    js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
  },
})
json(resolve(api, "package.json"), { type: "module" })
json(resolve(api, ".vc-config.json"), {
  runtime: "nodejs22.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  // Frankfurt, close to the learners. Create the database there too.
  regions: ["fra1"],
  // Reading photos takes the longest.
  maxDuration: 120,
})
json(resolve(out, "config.json"), {
  version: 3,
  routes: [
    { src: "/.*", headers: SECURITY_HEADERS, continue: true },
    {
      src: "/(assets|audio)/.*",
      headers: { "Cache-Control": FOREVER },
      continue: true,
    },
    { src: "/api/.*", dest: "/api" },
    { handle: "filesystem" },
    // Every other address is a page of the app. A missing file is an error.
    { src: "/[^.]*", dest: "/index.html" },
    { src: "/.*", status: 404, headers: { "Cache-Control": "no-store" } },
  ],
})
