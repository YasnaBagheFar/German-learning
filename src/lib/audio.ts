import { audioFile } from "@shared/content.ts"

export type Failure = "blocked" | "load" | "no-voice" | "device"
export type Result = { ok: true } | { ok: false; reason: Failure }

// One player for everything. iPhones allow sound only from a player that was
// started by a tap, and a new sound should stop the old one.
let player: HTMLAudioElement | undefined
let stopLast = () => {}

/** Plays a bundled recording. Resolves once sound is really running. */
export async function playRecording(text: string): Promise<Result> {
  const url = `/audio/${audioFile(text)}`
  const first = await play(url)
  if (first.ok || first.reason === "blocked") return first
  // Again without the offline copy, in case that one is broken.
  return play(`${url}?direct`)
}

function play(url: string): Promise<Result> {
  stopLast()
  window.speechSynthesis?.cancel()
  const audio = (player ??= new Audio())
  audio.preload = "auto"
  return new Promise((resolve) => {
    const done = (result: Result) => {
      clearTimeout(timeout)
      for (const [name, fn] of events) audio.removeEventListener(name, fn)
      stopLast = () => {}
      resolve(result)
    }
    const failed = () => done({ ok: false, reason: "load" })
    // "playing" alone is not proof: wait until the time moves.
    const moved = () => audio.currentTime > 0 && done({ ok: true })
    const events = [
      ["timeupdate", moved],
      ["ended", () => done({ ok: true })],
      ["error", failed],
    ] as const
    const timeout = setTimeout(failed, 8000)
    for (const [name, fn] of events) audio.addEventListener(name, fn)
    // A newer tap replaces this sound. That is not a failure.
    stopLast = () => done({ ok: true })
    audio.src = url
    audio.play().catch((error: DOMException) => {
      if (error.name === "AbortError") return
      done({
        ok: false,
        reason: error.name === "NotAllowedError" ? "blocked" : "load",
      })
    })
  })
}

/** The device's own voice, only for cards a learner added. */
export function playDeviceVoice(text: string): Promise<Result> {
  stopLast()
  player?.pause()
  const synth = window.speechSynthesis
  if (!synth || typeof SpeechSynthesisUtterance === "undefined")
    return Promise.resolve({ ok: false, reason: "device" })
  const voices = synth.getVoices()
  const german = voices.find((v) => v.lang.toLowerCase().startsWith("de"))
  if (voices.length && !german)
    return Promise.resolve({ ok: false, reason: "no-voice" })
  return new Promise((resolve) => {
    synth.cancel()
    const speech = new SpeechSynthesisUtterance(text)
    speech.lang = "de-DE"
    speech.rate = 0.9
    if (german) speech.voice = german
    const timeout = setTimeout(() => {
      synth.cancel()
      resolve({ ok: false, reason: "device" })
    }, 3000)
    speech.onstart = () => {
      clearTimeout(timeout)
      resolve({ ok: true })
    }
    speech.onerror = (event) => {
      clearTimeout(timeout)
      const replaced =
        event.error === "interrupted" || event.error === "canceled"
      resolve(replaced ? { ok: true } : { ok: false, reason: "device" })
    }
    synth.speak(speech)
  })
}
// Some browsers load their voices only after the first question.
window.speechSynthesis?.getVoices()
