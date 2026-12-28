import type { Card, Level } from "./content.ts"

// The learner's data, and the changes ("ops") the app sends to the server.
// There is no learner ID anywhere in here: the server takes it from the cookie.
// The server checks every op with server/schemas.ts.

export type OwnCard = Card & { level: Level; own: true }

export type Note = { id: string; level: Level; title: string; body: string }

export type Attempt = {
  id: string
  level: Level
  score: number
  total: number
  answers: {
    question: string
    given: string
    right: string
    why: string
    ok: boolean
  }[]
}

export type Op = { id: string; at: number } & (
  | { type: "mark"; known: boolean }
  | { type: "read"; read: boolean }
  | { type: "exercise"; correct: boolean }
  | { type: "mock"; value: Attempt }
  | { type: "card"; value: OwnCard }
  | { type: "card-delete" }
  | { type: "note"; value: Note }
  | { type: "note-delete" }
  | { type: "pref"; id: "level" | "last"; value: string }
)

export type LearnerState = {
  marks: Record<string, { known: boolean; at: number }>
  reads: Record<string, { read: boolean; at: number }>
  exercises: Record<string, { correct: boolean; at: number }>
  mocks: Record<string, { value: Attempt; at: number }>
  cards: Record<string, { value: OwnCard; at: number }>
  notes: Record<string, { value: Note; at: number }>
  prefs: Record<string, { value: string; at: number }>
}

export const emptyState = (): LearnerState => ({
  marks: {},
  reads: {},
  exercises: {},
  mocks: {},
  cards: {},
  notes: {},
  prefs: {},
})

export type StateResponse = {
  state: LearnerState
  email: string | null
}
export type Features = { photo: boolean; email: boolean; database: boolean }

const without = <T>(map: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(map).filter(([k]) => k !== key))

const newer = <T extends { at: number }>(
  map: Record<string, T>,
  key: string,
  value: T
) => (map[key] && map[key].at > value.at ? map : { ...map, [key]: value })

/** Applies one change. The newest change wins, on the server too. */
export function applyOp(s: LearnerState, op: Op): LearnerState {
  switch (op.type) {
    case "mark":
      return {
        ...s,
        marks: newer(s.marks, op.id, { known: op.known, at: op.at }),
      }
    case "read":
      return {
        ...s,
        reads: newer(s.reads, op.id, { read: op.read, at: op.at }),
      }
    case "exercise":
      return {
        ...s,
        exercises: newer(s.exercises, op.id, {
          correct: op.correct,
          at: op.at,
        }),
      }
    case "mock":
      return {
        ...s,
        mocks: newer(s.mocks, op.id, { value: op.value, at: op.at }),
      }
    case "card":
      return {
        ...s,
        cards: newer(s.cards, op.id, { value: op.value as OwnCard, at: op.at }),
      }
    case "note":
      return {
        ...s,
        notes: newer(s.notes, op.id, { value: op.value, at: op.at }),
      }
    case "pref":
      return {
        ...s,
        prefs: newer(s.prefs, op.id, { value: op.value, at: op.at }),
      }
    case "card-delete":
      return {
        ...s,
        cards: without(s.cards, op.id),
        marks: without(s.marks, op.id),
      }
    case "note-delete":
      return { ...s, notes: without(s.notes, op.id) }
  }
}
