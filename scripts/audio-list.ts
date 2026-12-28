// Prints every text that needs a recording, as JSON: [{ file, text, slow }]
import { loadContent } from "./content.ts"
import {
  audioFile,
  canSpeak,
  LEVELS,
  spokenWord,
  VOICE_TEST,
} from "../shared/content.ts"

export function audioList() {
  const list = new Map<string, { file: string; text: string; slow: boolean }>()
  const add = (text: string, slow = false) => {
    if (canSpeak(text))
      list.set(audioFile(text), { file: audioFile(text), text, slow })
  }
  add(VOICE_TEST)
  for (const level of LEVELS) {
    const { cards, topics } = loadContent(level)
    for (const card of cards) {
      add(spokenWord(card), true)
      if (card.example) add(card.example.de)
    }
    for (const topic of topics)
      for (const p of [...topic.examples, ...topic.phrases]) add(p.de)
  }
  return [...list.values()]
}

if (process.argv[1]?.endsWith("audio-list.ts"))
  console.log(JSON.stringify(audioList()))
