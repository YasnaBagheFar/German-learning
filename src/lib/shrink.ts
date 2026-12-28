import type { PhotoImage } from "@shared/photo.ts"

/** Makes a phone photo small enough to send, and drops its GPS data. */
export async function shrink(
  file: File,
  maxBytes: number
): Promise<PhotoImage> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    for (const [side, quality] of [
      [2000, 0.8],
      [1600, 0.7],
      [1200, 0.6],
      [900, 0.5],
    ]) {
      const scale = Math.min(
        1,
        side / Math.max(image.naturalWidth, image.naturalHeight)
      )
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext("2d")!
      // Transparent pictures would turn black in a JPG.
      context.fillStyle = "white"
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL("image/jpeg", quality).split(",")[1]
      if (data && data.length * 0.75 <= maxBytes)
        return { type: "image/jpeg", data }
    }
    throw new Error("too_large")
  } finally {
    URL.revokeObjectURL(url)
  }
}
