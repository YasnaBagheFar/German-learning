import { SCHEMA } from "./schema.ts"

export type Row = Record<string, unknown>
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>
export type Db = {
  query: Query
  /** Runs everything in one transaction, or nothing. */
  tx: <T>(run: (query: Query) => Promise<T>) => Promise<T>
}

/** Any PostgreSQL server: Neon, Supabase, Render, your own. */
export async function connectPostgres(url: string): Promise<Db> {
  const { default: pg } = await import("pg")
  const pool = new pg.Pool({
    connectionString: url,
    max: 4,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  })
  // A dropped idle connection must not stop the server.
  pool.on("error", (error) => console.error("database:", error.message))
  const db: Db = {
    query: async (text, params) => (await pool.query(text, params)).rows,
    tx: async (run) => {
      const client = await pool.connect()
      try {
        await client.query("begin")
        const result = await run(
          async (text, params) => (await client.query(text, params)).rows
        )
        await client.query("commit")
        return result
      } catch (error) {
        await client.query("rollback").catch(() => {})
        throw error
      } finally {
        client.release()
      }
    },
  }
  // Two servers starting together must not create the tables twice.
  await pool.query(
    `begin; select pg_advisory_xact_lock(727274); ${SCHEMA} commit;`
  )
  return db
}

/** PostgreSQL inside Node, for local work and tests. No setup needed. */
export async function connectLocal(folder?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite")
  const lite = await PGlite.create(folder)
  await lite.exec(SCHEMA)
  return {
    query: async (text, params) => (await lite.query<Row>(text, params)).rows,
    tx: (run) =>
      lite.transaction((t) =>
        run(async (text, params) => (await t.query<Row>(text, params)).rows)
      ) as never,
  }
}
