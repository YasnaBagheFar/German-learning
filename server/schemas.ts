import { z } from "zod/mini"
import { KINDS, LEVELS } from "../shared/content.ts"

// Checks everything a browser sends. The types are in shared/state.ts.

const id = z.string().check(z.regex(/^[a-z0-9-]{1,80}$/))
const ownId = z.string().check(z.regex(/^own-[a-z0-9-]{1,60}$/))
const at = z.number().check(z.int(), z.nonnegative())
const text = (max: number) => z.string().check(z.maxLength(max))
const filled = (max: number) =>
  z.string().check(z.trim(), z.minLength(1), z.maxLength(max))

export const ownCardSchema = z.object({
  id: ownId,
  level: z.enum(LEVELS),
  topic: filled(60),
  kind: z.enum(KINDS),
  word: filled(120),
  articles: z.optional(
    z.array(z.enum(["der", "die", "das"])).check(z.maxLength(2))
  ),
  plural: z.optional(z.nullable(text(120))),
  pluralOnly: z.optional(z.boolean()),
  forms: z.optional(text(200)),
  meaning: filled(200),
  example: z.optional(z.object({ de: text(300), en: text(300) })),
  own: z.literal(true),
})

export const noteSchema = z.object({
  id: ownId,
  level: z.enum(LEVELS),
  title: filled(120),
  body: filled(5000),
})

export const attemptSchema = z.object({
  id: ownId,
  level: z.enum(LEVELS),
  score: z.number().check(z.int(), z.nonnegative(), z.maximum(100)),
  total: z.number().check(z.int(), z.positive(), z.maximum(100)),
  answers: z
    .array(
      z.object({
        question: text(400),
        given: text(400),
        right: text(400),
        why: text(400),
        ok: z.boolean(),
      })
    )
    .check(z.maxLength(60)),
})

export const opSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mark"), id, known: z.boolean(), at }),
  z.object({ type: z.literal("read"), id, read: z.boolean(), at }),
  z.object({ type: z.literal("exercise"), id, correct: z.boolean(), at }),
  z.object({ type: z.literal("mock"), id: ownId, value: attemptSchema, at }),
  z.object({ type: z.literal("card"), id: ownId, value: ownCardSchema, at }),
  z.object({ type: z.literal("card-delete"), id: ownId, at }),
  z.object({ type: z.literal("note"), id: ownId, value: noteSchema, at }),
  z.object({ type: z.literal("note-delete"), id: ownId, at }),
  z.object({
    type: z.literal("pref"),
    id: z.enum(["level", "last"]),
    value: text(300),
    at,
  }),
])
