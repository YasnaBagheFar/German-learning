// Keeps the app and every recording that was played once, for use offline.
const VERSION = "__VERSION__"
const FILES = ["__FILES__"]
const APP = `app-${VERSION}`
const AUDIO = "audio"

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(APP)
      .then((cache) => cache.addAll(["/", "/theme.js", "/icon.svg", ...FILES]))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name !== APP && name !== AUDIO)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== location.origin) return
  if (url.pathname.startsWith("/api/")) return
  if (request.mode === "navigate") event.respondWith(page(request))
  else if (url.pathname.startsWith("/audio/")) {
    // "?direct" is the second try of the app when a kept copy did not play.
    if (!url.search) event.respondWith(audio(request, event))
  } else event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)))
})

/** The newest page when there is a connection, the kept one when there is not. */
async function page(request) {
  const kept = () => caches.match("/")
  try {
    const slow = new Promise((resolve) => setTimeout(resolve, 3000)).then(kept)
    const fresh = fetch(request)
    fresh.catch(() => {})
    return (await Promise.race([fresh, slow])) ?? (await fresh)
  } catch {
    return (await kept()) ?? Response.error()
  }
}

/** Safari asks for a part of the file and refuses a normal full answer. */
async function audio(request, event) {
  const cache = await caches.open(AUDIO)
  let full = await cache.match(request.url)
  if (!full) {
    full = await fetch(request.url)
    if (full.status !== 200) return full
    event.waitUntil(cache.put(request.url, full.clone()).catch(() => {}))
  }
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "")
  if (!range) return full
  const bytes = await full.arrayBuffer()
  const start = Number(range[1])
  const end = Math.min(range[2] ? Number(range[2]) : Infinity, bytes.byteLength - 1)
  if (start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${bytes.byteLength}` },
    })
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}`,
      "Accept-Ranges": "bytes",
    },
  })
}
