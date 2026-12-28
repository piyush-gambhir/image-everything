export type InputFormat =
  "jpeg" | "jpg" | "png" | "webp" | "avif" | "gif" | "tiff" | "heic" | "heif"

export const INPUT_MIME_TO_FORMAT: Record<string, InputFormat> = {
  "image/jpeg": "jpeg",
  "image/jpg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "image/tiff": "tiff",
  "image/heic": "heic",
  "image/heif": "heif",
}

export const ACCEPTED_INPUT_MIMES = Object.keys(INPUT_MIME_TO_FORMAT)
