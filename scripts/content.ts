import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { Card, Level, Topic } from "../shared/content.ts"

const read = (path: string) =>
  JSON.parse(
    readFileSync(resolve(import.meta.dirname, "../content", path), "utf8")
  )

export const loadContent = (level: Level) => ({
  cards: read(`cards/${level}.json`).cards as Card[],
  topics: read(`grammar/${level}.json`).topics as Topic[],
})
