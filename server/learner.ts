import {
  emptyState,
  type Attempt,
  type LearnerState,
  type Note,
  type Op,
  type OwnCard,
} from "../shared/state.ts"
import type { Db, Query, Row } from "./db.ts"

// Every function here takes the learner ID from the verified cookie.
// Nothing in a request can name another learner.

const TABLES = {
  marks: "card_marks",
  reads: "grammar_reads",
  exercises: "exercise_results",
  mocks: "mock_attempts",
  cards: "custom_cards",
  notes: "custom_notes",
  prefs: "prefs",
} as const

/** The most rows one learner can have, so nobody can fill the database. */
export const LIMITS = {
  card_marks: 6000,
  grammar_reads: 500,
  exercise_results: 3000,
  mock_attempts: 300,
  custom_cards: 3000,
  custom_notes: 500,
  prefs: 10,
}
export class LimitError extends Error {}

export async function loadState(
  query: Query,
  learner: string
): Promise<LearnerState> {
  const state = emptyState()
  const read = async (key: keyof LearnerState, map: (r: Row) => object) => {
    const rows = await query(
      `select * from ${TABLES[key]} where learner_id = $1`,
      [learner]
    )
    for (const r of rows)
      (state[key] as Record<string, unknown>)[r.id as string] = {
        ...map(r),
        at: Number(r.updated_at),
      }
  }
  await read("marks", (r) => ({ known: r.known }))
  await read("reads", (r) => ({ read: r.is_read }))
  await read("exercises", (r) => ({ correct: r.correct }))
  await read("mocks", (r) => ({ value: r.value as Attempt }))
  await read("cards", (r) => ({ value: r.value as OwnCard }))
  await read("notes", (r) => ({ value: r.value as Note }))
  await read("prefs", (r) => ({ value: r.value }))
  return state
}

async function upsert(
  query: Query,
  learner: string,
  table: keyof typeof LIMITS,
  column: string,
  id: string,
  value: unknown,
  at: number
) {
  const rows = await query(
    `insert into ${table} (learner_id, id, ${column}, updated_at)
     select $1::uuid, $2::text, $3, $4::bigint
     where exists (select 1 from ${table} where learner_id = $1 and id = $2)
        or (select count(*) from ${table} where learner_id = $1) < ${LIMITS[table]}
     on conflict (learner_id, id) do update
       set ${column} = excluded.${column}, updated_at = excluded.updated_at
       where excluded.updated_at >= ${table}.updated_at
     returning id`.replace(
      "$3,",
      column === "value" && table !== "prefs"
        ? "$3::jsonb,"
        : column === "value"
          ? "$3::text,"
          : "$3::boolean,"
    ),
    [learner, id, typeof value === "object" ? JSON.stringify(value) : value, at]
  )
  if (rows.length) return
  // No row came back: either a newer value is stored already, or the limit is reached.
  const [old] = await query(
    `select 1 from ${table} where learner_id = $1 and id = $2`,
    [learner, id]
  )
  if (!old) throw new LimitError(table)
}

export async function applyOps(db: Db, learner: string, ops: Op[]) {
  const now = Date.now()
  await db.tx(async (query) => {
    await ensureLearner(query, learner)
    for (const op of ops) {
      // A phone with a wrong clock must not block later changes.
      const at = Math.min(op.at, now)
      const put = (
        table: keyof typeof LIMITS,
        column: string,
        value: unknown
      ) => upsert(query, learner, table, column, op.id, value, at)
      if (op.type === "mark") await put("card_marks", "known", op.known)
      else if (op.type === "read")
        await put("grammar_reads", "is_read", op.read)
      else if (op.type === "exercise")
        await put("exercise_results", "correct", op.correct)
      else if (op.type === "mock")
        await put("mock_attempts", "value", { ...op.value, id: op.id })
      else if (op.type === "card")
        await put("custom_cards", "value", { ...op.value, id: op.id })
      else if (op.type === "note")
        await put("custom_notes", "value", { ...op.value, id: op.id })
      else if (op.type === "pref") await put("prefs", "value", op.value)
      else if (op.type === "card-delete") {
        await remove(query, learner, "custom_cards", op.id)
        await remove(query, learner, "card_marks", op.id)
      } else await remove(query, learner, "custom_notes", op.id)
    }
  })
}

const remove = (query: Query, learner: string, table: string, id: string) =>
  query(`delete from ${table} where learner_id = $1 and id = $2`, [learner, id])

export const ensureLearner = (query: Query, learner: string) =>
  query("insert into learners (id) values ($1) on conflict do nothing", [
    learner,
  ])

/** Clears marks, read topics, exercises and exams. Own cards and notes stay. */
export async function resetProgress(db: Db, learner: string) {
  await db.tx(async (query) => {
    for (const t of [
      "card_marks",
      "grammar_reads",
      "exercise_results",
      "mock_attempts",
      "prefs",
    ])
      await query(`delete from ${t} where learner_id = $1`, [learner])
  })
}

/** Deletes the learner. The database deletes all their rows with it. */
export async function deleteLearner(db: Db, learner: string) {
  await db.tx(async (query) => {
    await query(
      `delete from login_tokens where email =
         (select email from learners where id = $1)`,
      [learner]
    )
    await query("delete from learners where id = $1", [learner])
  })
}

export async function emailOf(query: Query, learner: string) {
  const [row] = await query("select email from learners where id = $1", [
    learner,
  ])
  return (row?.email as string | null | undefined) ?? null
}

/**
 * Signs a browser in and returns the learner it belongs to from now on.
 * Progress made without an account is merged into the account.
 */
export async function signIn(
  db: Db,
  current: string,
  email: string
): Promise<string> {
  return db.tx(async (query) => {
    await ensureLearner(query, current)
    const currentEmail = await emailOf(query, current)
    if (currentEmail === email) return current
    const [account] = await query(
      "select id from learners where email = $1 for update",
      [email]
    )
    if (!account) {
      // First sign-in: this browser's learner becomes the account...
      if (!currentEmail) {
        await query("update learners set email = $2 where id = $1", [
          current,
          email,
        ])
        return current
      }
      // ...unless it already belongs to another email. Then start a new one.
      const id = crypto.randomUUID()
      await query("insert into learners (id, email) values ($1, $2)", [
        id,
        email,
      ])
      return id
    }
    const target = account.id as string
    if (!currentEmail) {
      const from = await loadState(query, current)
      const into = await loadState(query, target)
      await merge(query, target, from, into)
      await query("delete from learners where id = $1", [current])
    }
    return target
  })
}

/** Row by row, the newer one wins. */
async function merge(
  query: Query,
  target: string,
  from: LearnerState,
  into: LearnerState
) {
  const put = async (
    key: keyof LearnerState,
    column: string,
    pick: (x: never) => unknown
  ) => {
    for (const [id, item] of Object.entries(from[key])) {
      const existing = into[key][id]
      if (existing && existing.at >= item.at) continue
      try {
        const table = TABLES[key]
        await upsert(
          query,
          target,
          table,
          column,
          id,
          pick(item as never),
          item.at
        )
      } catch (error) {
        if (!(error instanceof LimitError)) throw error
      }
    }
  }
  const value = (x: { value: unknown }) => x.value
  await put("marks", "known", (x: { known: boolean }) => x.known)
  await put("reads", "is_read", (x: { read: boolean }) => x.read)
  await put("exercises", "correct", (x: { correct: boolean }) => x.correct)
  await put("mocks", "value", value)
  await put("cards", "value", value)
  await put("notes", "value", value)
  await put("prefs", "value", value)
}
