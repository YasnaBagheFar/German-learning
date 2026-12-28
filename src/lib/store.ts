import { useSyncExternalStore } from "react"
import {
  applyOp,
  emptyState,
  type Features,
  type LearnerState,
  type Op,
  type StateResponse,
} from "@shared/state.ts"

// The app always works from the copy on this device. Every change is applied
// here at once, kept in a queue, and sent to the server in the background.

type Sync = "loading" | "saved" | "waiting" | "local"
type Store = {
  state: LearnerState
  queue: Record<string, Op>
  email: string | null
  features: Features
  sync: Sync
}

const KEY = "study-set"
const NO_FEATURES: Features = { photo: false, email: false, database: true }

function read(): Store {
  const fresh: Store = {
    state: emptyState(),
    queue: {},
    email: null,
    features: NO_FEATURES,
    sync: "loading",
  }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}")
    return {
      ...fresh,
      state: { ...fresh.state, ...saved.state },
      queue: saved.queue ?? {},
      email: saved.email ?? null,
    }
  } catch {
    return fresh
  }
}

let store = read()
const listeners = new Set<() => void>()

function set(change: Partial<Store>) {
  store = { ...store, ...change }
  try {
    const { state, queue, email } = store
    localStorage.setItem(KEY, JSON.stringify({ state, queue, email }))
  } catch {
    // Storage is full or blocked. The server copy still works.
  }
  for (const listener of listeners) listener()
}

export function useStore(): Store {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => store
  )
}
export const getStore = () => store

export class ApiError extends Error {
  status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}

export async function api<T>(path: string, json?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: json === undefined ? "GET" : "POST",
      headers:
        json === undefined ? undefined : { "Content-Type": "application/json" },
      body: json === undefined ? undefined : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(0, "offline")
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || !body)
    throw new ApiError(response.status, body?.error ?? "server")
  return body as T
}

// ------------------------------------------------------------------- Syncing

let running: Promise<void> | undefined
let loading: Promise<void> | undefined
/**
 * true once the server has answered and the cookie is set. Two first requests
 * at the same time would make two learners, and the data of one would be lost.
 */
let greeted = false
let timer: ReturnType<typeof setTimeout> | undefined
let pause = 2000
/** Changes when the learner changes, so late answers for the old one are dropped. */
let session = 0
/** Counts sent batches, to notice when a loaded server copy is already old. */
let sent = 0

const later = (ms: number) => {
  clearTimeout(timer)
  timer = setTimeout(() => void send(), ms)
}

/** Sends the queue. Tries again later when there is no connection. */
export function send(): Promise<void> {
  if (running) return running
  const run = push().finally(() => {
    if (running === run) running = undefined
  })
  return (running = run)
}

async function push() {
  const mine = session
  if (!greeted) await refresh()
  if (!greeted || mine !== session) return
  try {
    while (Object.keys(store.queue).length) {
      const batch = Object.entries(store.queue).slice(0, 200)
      try {
        await api("/sync", { ops: batch.map(([, op]) => op) })
      } catch (error) {
        const status = error instanceof ApiError ? error.status : 0
        // The server will never take these. Waiting would block all others.
        if (status !== 400 && status !== 413) throw error
        if (batch.length > 1) {
          await oneByOne(batch)
          if (mine !== session) return
          continue
        }
        console.error("A change was refused", batch[0][1])
      }
      if (mine !== session) return
      sent++
      const queue = { ...store.queue }
      // Keep a change that was replaced while the old one was on its way.
      for (const [key, op] of batch) if (queue[key] === op) delete queue[key]
      set({ queue })
    }
    pause = 2000
    if (store.sync !== "saved") set({ sync: "saved" })
  } catch (error) {
    if (mine !== session) return
    const local = error instanceof ApiError && error.message === "no_database"
    set({ sync: local ? "local" : "waiting" })
    pause = Math.min(pause * 2, 5 * 60_000)
    later(pause)
  }
}

async function oneByOne(batch: [string, Op][]) {
  const mine = session
  for (const [key, op] of batch) {
    try {
      await api("/sync", { ops: [op] })
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      if (status !== 400 && status !== 413) throw error
    }
    if (mine !== session) return
    sent++
    const queue = { ...store.queue }
    if (queue[key] === op) delete queue[key]
    set({ queue })
  }
}

/** Makes a change: at once on this device, soon on the server. */
export function change(op: Op) {
  const kind = op.type.replace("-delete", "")
  const queue = { ...store.queue, [`${kind}:${op.id}`]: op }
  if (op.type === "card-delete") delete queue[`mark:${op.id}`]
  set({ state: applyOp(store.state, op), queue })
  later(400)
}

/** Loads the server copy and puts changes that are not sent yet on top. */
export function refresh(): Promise<void> {
  if (loading) return loading
  const load = loadState().finally(() => {
    if (loading === load) loading = undefined
  })
  return (loading = load)
}

async function loadState(): Promise<void> {
  const mine = session
  const before = sent
  try {
    const { state, email } = await api<StateResponse>("/state")
    if (mine !== session) return
    if (before !== sent) return loadState()
    greeted = true
    set({
      state: Object.values(store.queue).reduce(applyOp, {
        ...emptyState(),
        ...state,
      }),
      email,
      sync: Object.keys(store.queue).length ? "waiting" : "saved",
    })
    void send()
  } catch (error) {
    if (mine !== session) return
    const local = error instanceof ApiError && error.message === "no_database"
    set({ sync: local ? "local" : "waiting" })
    pause = Math.min(pause * 2, 5 * 60_000)
    later(pause)
  }
}

/** Runs once when the app opens. */
export async function start() {
  await refresh()
  api<Features>("/features").then(
    (features) => set({ features }),
    () => {}
  )
  // Another tab changed something: take over its copy.
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return
    const { state, queue, email } = read()
    store = { ...store, state, queue, email }
    for (const listener of listeners) listener()
  })
  window.addEventListener("online", () => void refresh())
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refresh()
    else if (Object.keys(store.queue).length) void send()
  })
}

/** Sends everything that waits. Throws when that is not possible now. */
export async function flush() {
  await send()
  if (Object.keys(store.queue).length) throw new ApiError(0, "offline")
}

/** Forgets this device's copy, after signing out, in, or deleting. */
export async function forget() {
  session++
  clearTimeout(timer)
  running = undefined
  loading = undefined
  set({ state: emptyState(), queue: {}, email: null, sync: "loading" })
  await refresh()
}

export async function resetProgress() {
  await flush()
  await api("/reset", {})
  await forget()
}
export async function deleteEverything() {
  // Whatever still waits belongs to the data that goes away.
  session++
  clearTimeout(timer)
  await api("/delete", {})
  await forget()
}
export async function signOut() {
  await flush()
  await api("/auth/signout", {})
  await forget()
}
export async function confirmSignIn(token: string) {
  await flush()
  await api("/auth/confirm", { token })
  await forget()
}

export const newId = () => {
  const random = crypto.getRandomValues(new Uint8Array(12))
  return `own-${Array.from(random, (b) => b.toString(16).padStart(2, "0")).join("")}`
}
