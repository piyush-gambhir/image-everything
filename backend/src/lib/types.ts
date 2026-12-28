export type OutputFormat = "jpeg" | "png" | "webp" | "avif" | "gif";

export const OUTPUT_FORMAT_TO_MIME: Record<OutputFormat, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
};
