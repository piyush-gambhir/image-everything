import {
  LIMITS,
  OUTPUT_FORMATS,
  type InputFormat,
  type OutputFormat,
} from "@image-everything/contracts";
import sharp, { type Metadata, type Sharp } from "sharp";

import { throwIfCancelled } from "./cancellation";
import { DomainError } from "./errors";
import { decodeHeic, readHeicSize } from "./heic";
import { getCapabilities } from "./runtime";
import { isHeifFamily, sniffImageFormat } from "./sniff";

export type OpenedImage = {
  image: Sharp;
  metadata: Metadata;
  format: InputFormat;
  width: number;
  height: number;
};

type StillImageDescription = Pick<
  OpenedImage,
  "format" | "width" | "height"
> & { metadata: Partial<Metadata> };

// What sharp reports for the raw RGBA pixels openStillImage decodes HEIC into.
const DECODED_HEIC_METADATA: Partial<Metadata> = {
  channels: 4,
  hasAlpha: true,
  space: "srgb",
  isProgressive: false,
  hasProfile: false,
};

function sharpInput(buffer: Buffer): Sharp {
  return sharp(buffer, {
    failOn: "warning",
    limitInputPixels: LIMITS.maxInputPixels,
    unlimited: false,
  }).timeout({ seconds: Math.ceil(LIMITS.deadlineMs / 1000) });
}

async function acceptedFormat(buffer: Buffer): Promise<InputFormat> {
  if (buffer.length === 0) {
    throw new DomainError("MISSING_INPUT", "The uploaded image is empty.", 400);
  }
  if (buffer.length > LIMITS.maxUploadBytes) {
    throw new DomainError(
      "UPLOAD_TOO_LARGE",
      `One image may not exceed ${LIMITS.maxUploadBytes} bytes.`,
      413,
    );
  }

  const format = sniffImageFormat(buffer);
  const capabilities = await getCapabilities();
  if (!capabilities.formats.decode.includes(format)) {
    throw new DomainError(
      "CODEC_UNAVAILABLE",
      `The running worker cannot decode ${format.toUpperCase()}.`,
      415,
    );
  }
  return format;
}

/**
 * Like openStillImage, for callers that never read pixels: HEIC input is
 * described from its container header instead of being decoded in full.
 */
export async function describeStillImage(
  buffer: Buffer,
): Promise<StillImageDescription> {
  const format = await acceptedFormat(buffer);
  if (!isHeifFamily(format)) return openStillImage(buffer);
  try {
    const { width, height } = await readHeicSize(buffer);
    if (width <= 0 || height <= 0) throw new Error("Invalid HEIC dimensions.");
    return { format, width, height, metadata: DECODED_HEIC_METADATA };
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError(
      "CORRUPT_INPUT",
      "The HEIC/HEIF image could not be decoded.",
      422,
      { cause: error },
    );
  }
}

export async function openStillImage(buffer: Buffer): Promise<OpenedImage> {
  const format = await acceptedFormat(buffer);
  let image: Sharp;
  let metadata: Metadata;
  throwIfCancelled();
  if (isHeifFamily(format)) {
    try {
      const decoded = await decodeHeic(buffer);
      image = sharp(decoded.data, {
        raw: {
          width: decoded.width,
          height: decoded.height,
          channels: decoded.channels,
        },
        limitInputPixels: LIMITS.maxInputPixels,
      }).timeout({ seconds: Math.ceil(LIMITS.deadlineMs / 1000) });
      metadata = await image.metadata();
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError(
        "CORRUPT_INPUT",
        "The HEIC/HEIF image could not be decoded.",
        422,
        { cause: error },
      );
    }
  } else {
    try {
      image = sharpInput(buffer);
      metadata = await image.metadata();
    } catch (error) {
      if (
        error instanceof Error &&
        /pixel limit|exceeds.*pixels?/i.test(error.message)
      ) {
        throw new DomainError(
          "INPUT_PIXELS_EXCEEDED",
          `The decoded image exceeds ${LIMITS.maxInputPixels} pixels.`,
          413,
          { cause: error },
        );
      }
      throw new DomainError(
        "CORRUPT_INPUT",
        "The uploaded bytes are not a valid supported still image.",
        422,
        { cause: error },
      );
    }
  }

  const pages = metadata.pages ?? 1;
  if (
    pages > 1 ||
    (metadata.pageHeight !== undefined &&
      metadata.height !== metadata.pageHeight)
  ) {
    throw new DomainError(
      "ANIMATED_INPUT_UNSUPPORTED",
      "Animated and multi-page images are outside the v2 still-image boundary.",
      422,
    );
  }
  const rawWidth = metadata.width ?? 0;
  const rawHeight = metadata.pageHeight ?? metadata.height ?? 0;
  if (rawWidth <= 0 || rawHeight <= 0) {
    throw new DomainError(
      "CORRUPT_INPUT",
      "The image does not contain valid dimensions.",
      422,
    );
  }
  if (rawWidth * rawHeight > LIMITS.maxInputPixels) {
    throw new DomainError(
      "INPUT_PIXELS_EXCEEDED",
      `The decoded image exceeds ${LIMITS.maxInputPixels} pixels.`,
      413,
    );
  }

  const swapsAxes =
    metadata.orientation !== undefined && metadata.orientation >= 5;
  return {
    image: image.rotate(),
    metadata,
    format,
    width: swapsAxes ? rawHeight : rawWidth,
    height: swapsAxes ? rawWidth : rawHeight,
  };
}

export async function ensureOutputFormat(format: OutputFormat): Promise<void> {
  const capabilities = await getCapabilities();
  if (!capabilities.formats.encode.includes(format)) {
    throw new DomainError(
      "CODEC_UNAVAILABLE",
      `The running worker cannot encode ${format.toUpperCase()}.`,
      415,
    );
  }
}

export async function sourceOutputFormat(
  format: InputFormat,
): Promise<OutputFormat> {
  if (!OUTPUT_FORMATS.includes(format as OutputFormat)) {
    throw new DomainError(
      "INVALID_OPERATION_COMBINATION",
      `${format.toUpperCase()} input requires an explicit encodable output format.`,
      422,
    );
  }
  const output = format as OutputFormat;
  await ensureOutputFormat(output);
  return output;
}

/**
 * Call before openStillImage when the output format will come from
 * sourceOutputFormat: HEIC cannot be encoded, so reject it from its first bytes
 * instead of after a full decode. Anything openStillImage would refuse without
 * decoding is left for it to report.
 */
export async function assertSourceEncodable(buffer: Buffer): Promise<void> {
  if (buffer.length === 0 || buffer.length > LIMITS.maxUploadBytes) return;
  const format = sniffImageFormat(buffer);
  if (!isHeifFamily(format)) return;
  const capabilities = await getCapabilities();
  if (capabilities.formats.decode.includes(format)) {
    await sourceOutputFormat(format);
  }
}

export function enforceOutputDimensions(width: number, height: number): void {
  if (
    width <= 0 ||
    height <= 0 ||
    width > LIMITS.maxOutputDimension ||
    height > LIMITS.maxOutputDimension ||
    width * height > LIMITS.maxOutputPixels
  ) {
    throw new DomainError(
      "OUTPUT_LIMIT_EXCEEDED",
      `Output must remain within ${LIMITS.maxOutputDimension}px per edge and ${LIMITS.maxOutputPixels} pixels.`,
      413,
    );
  }
}
