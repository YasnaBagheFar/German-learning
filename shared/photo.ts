import type { Card } from "./content.ts"

export const MAX_PHOTOS = 4
/** Bytes of all photos together. The app makes them smaller first. */
export const MAX_PHOTO_BYTES = 3_000_000

export type PhotoImage = {
  type: "image/jpeg" | "image/png" | "image/webp"
  /** base64 */
  data: string
}
export type PhotoCard = Omit<Card, "id" | "topic" | "level" | "own">
