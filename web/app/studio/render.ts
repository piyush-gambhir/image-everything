export const looks = ["Original", "Vivid", "Film", "Mono"] as const
export const channels = ["Red", "Green", "Blue", "Alpha"] as const
export type Look = (typeof looks)[number] | (typeof channels)[number]

export function extractChannel(pixels: Uint8ClampedArray, index: number) {
  for (let i = 0; i < pixels.length; i += 4) {
    const value = pixels[i + index]
    pixels[i] = pixels[i + 1] = pixels[i + 2] = value
    pixels[i + 3] = 255
  }
}
export type Format = "jpeg" | "png" | "webp"

export function dimensions(image: HTMLImageElement, limit: number) {
  const scale = Math.min(
    1,
    limit / Math.max(image.naturalWidth, image.naturalHeight)
  )
  return {
    width: Math.max(1, Math.round(image.naturalWidth * scale)),
    height: Math.max(1, Math.round(image.naturalHeight * scale)),
  }
}

export function renderPhoto(
  image: HTMLImageElement,
  limit: number,
  look: Look,
  format: Format,
  quality: number
) {
  const canvas = document.createElement("canvas")
  Object.assign(canvas, dimensions(image, limit))
  const { width, height } = canvas
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas unavailable")
  const channel = channels.findIndex((name) => name === look)
  if (format === "jpeg" && channel < 0) {
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, width, height)
  }
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(image, 0, 0, width, height)
  if (look !== "Original") {
    const frame = ctx.getImageData(0, 0, width, height)
    const pixels = frame.data
    if (channel >= 0) extractChannel(pixels, channel)
    else
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i],
          g = pixels[i + 1],
          b = pixels[i + 2]
        const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b
        if (look === "Mono") {
          pixels[i] = pixels[i + 1] = pixels[i + 2] = (gray - 128) * 1.14 + 128
        } else if (look === "Film") {
          pixels[i] = r * 0.94 + 22
          pixels[i + 1] = g * 0.9 + 12
          pixels[i + 2] = b * 0.76 + 22
        } else {
          pixels[i] = r * 1.4 - gray * 0.32 - 10
          pixels[i + 1] = g * 1.4 - gray * 0.32 - 10
          pixels[i + 2] = b * 1.4 - gray * 0.32 - 10
        }
      }
    ctx.putImageData(frame, 0, 0)
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === "image/" + format) resolve(blob)
        else reject(new Error("Unsupported format"))
      },
      "image/" + format,
      quality / 100
    )
  })
}
