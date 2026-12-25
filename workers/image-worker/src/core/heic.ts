import heicDecode from "heic-decode";

import { LIMITS } from "@image-everything/contracts";

import { DomainError } from "./errors";

type HeicImages = Awaited<ReturnType<typeof heicDecode.all>>;

function primaryStillImage(images: HeicImages): HeicImages[number] {
  if (images.length > 1) {
    throw new DomainError(
      "ANIMATED_INPUT_UNSUPPORTED",
      "HEIC containers with multiple images are outside the still-image boundary.",
      422,
    );
  }
  const primary = images[0];
  if (!primary) {
    throw new DomainError(
      "CORRUPT_INPUT",
      "HEIC file has no primary image.",
      422,
    );
  }
  if (primary.width * primary.height > LIMITS.maxInputPixels) {
    throw new DomainError(
      "INPUT_PIXELS_EXCEEDED",
      `The decoded HEIC image exceeds ${LIMITS.maxInputPixels} pixels.`,
      413,
    );
  }
  return primary;
}

/** Reads the dimensions from the container without decoding any pixels. */
export async function readHeicSize(
  buffer: Buffer,
): Promise<{ width: number; height: number }> {
  const images = await heicDecode.all({ buffer });
  try {
    const { width, height } = primaryStillImage(images);
    return { width, height };
  } finally {
    images.dispose();
  }
}

export async function decodeHeic(buffer: Buffer): Promise<{
  data: Buffer;
  width: number;
  height: number;
  channels: 4;
}> {
  const images = await heicDecode.all({ buffer });
  try {
    const primary = primaryStillImage(images);
    const decoded = await primary.decode();
    const view = new Uint8Array(
      decoded.data.buffer,
      decoded.data.byteOffset,
      decoded.data.byteLength,
    );
    return {
      data: Buffer.from(view),
      width: decoded.width,
      height: decoded.height,
      channels: 4,
    };
  } finally {
    images.dispose();
  }
}
