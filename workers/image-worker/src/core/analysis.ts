import {
  type CompareOptions,
  type CompareResult,
  type HistogramOptions,
  type HistogramResult,
  type PaletteOptions,
  type PaletteResult,
  type StatsOptions,
  type StatsResult,
} from "@image-everything/contracts";
import sharp from "sharp";

import { DomainError } from "./errors";
import {
  enforceOutputDimensions,
  openStillImage,
  type OpenedImage,
} from "./input";
import { encodeImage, type ImageExecutionResult } from "./output";

export async function imageStats(
  buffer: Buffer,
  options: StatsOptions,
): Promise<StatsResult> {
  const opened = await openStillImage(buffer);
  const stats = await opened.image.clone().toColourspace("srgb").stats();
  return {
    width: opened.width,
    height: opened.height,
    space: opened.metadata.space ?? "srgb",
    channels: options.includeChannels
      ? stats.channels.map((channel) => ({
          min: channel.min,
          max: channel.max,
          sum: channel.sum,
          squaresSum: channel.squaresSum,
          mean: channel.mean,
          stdev: channel.stdev,
          minX: channel.minX,
          minY: channel.minY,
          maxX: channel.maxX,
          maxY: channel.maxY,
        }))
      : [],
    isOpaque: stats.isOpaque,
    entropy: stats.entropy,
    sharpness: stats.sharpness,
    dominant: stats.dominant,
  };
}

export async function imagePalette(
  buffer: Buffer,
  options: PaletteOptions,
): Promise<PaletteResult> {
  const opened = await openStillImage(buffer);
  const { data, info } = await opened.image
    .clone()
    .toColourspace("srgb")
    .removeAlpha()
    .resize({
      width: options.sampleSize,
      height: options.sampleSize,
      fit: "inside",
      withoutEnlargement: true,
      kernel: "nearest",
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const counts = new Map<number, number>();
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const r = data[offset] ?? 0;
    const g = data[offset + 1] ?? r;
    const b = data[offset + 2] ?? r;
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const pixels = info.width * info.height;
  const colors = [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0] - right[0])
    .slice(0, options.colors)
    .map(([key, count]) => {
      const r = (((key >> 10) & 31) << 3) + 4;
      const g = (((key >> 5) & 31) << 3) + 4;
      const b = ((key & 31) << 3) + 4;
      return {
        hex: `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`,
        rgb: [r, g, b] as [number, number, number],
        count,
        percentage: pixels === 0 ? 0 : (count / pixels) * 100,
      };
    });
  return { samplePixels: pixels, colors };
}

const HISTOGRAM_CHUNK_PIXELS = 1_048_576;

function countPixels(
  data: Buffer,
  start: number,
  end: number,
  step: number,
  mode: HistogramOptions["mode"],
  counts: Uint32Array[],
): void {
  const [first, green, blue, alpha] = counts;
  if (mode === "luminance") {
    for (let offset = start; offset < end; offset += step) {
      const r = data[offset] ?? 0;
      const g = data[offset + 1] ?? r;
      const b = data[offset + 2] ?? r;
      // Same as Math.round for all 2^24 colours, and cheaper.
      first![(0.2126 * r + 0.7152 * g + 0.0722 * b + 0.5) | 0]! += 1;
    }
    return;
  }
  for (let offset = start; offset < end; offset += step) {
    const r = data[offset] ?? 0;
    first![r]! += 1;
    green![data[offset + 1] ?? r]! += 1;
    blue![data[offset + 2] ?? r]! += 1;
    if (alpha) alpha[data[offset + 3] ?? 255]! += 1;
  }
}

export async function imageHistogram(
  buffer: Buffer,
  options: HistogramOptions,
): Promise<HistogramResult> {
  const opened = await openStillImage(buffer);
  const rgba = options.mode === "rgba";
  let pipeline = opened.image.clone().toColourspace("srgb");
  pipeline = rgba ? pipeline.ensureAlpha() : pipeline.removeAlpha();
  const { data, info } = await pipeline
    .raw()
    .toBuffer({ resolveWithObject: true });
  const names =
    options.mode === "luminance"
      ? ["luminance"]
      : rgba
        ? ["red", "green", "blue", "alpha"]
        : ["red", "green", "blue"];
  const counts = names.map(() => new Uint32Array(256));
  const chunk = HISTOGRAM_CHUNK_PIXELS * info.channels;
  for (let start = 0; start < data.length; start += chunk) {
    // Let other requests run between chunks of a large image.
    if (start > 0) await new Promise((resolve) => setImmediate(resolve));
    const end = Math.min(data.length, start + chunk);
    countPixels(data, start, end, info.channels, options.mode, counts);
  }
  const channels = Object.fromEntries(
    names.map((name, index) => {
      const bins = Array<number>(options.bins).fill(0);
      counts[index]!.forEach((count, value) => {
        bins[Math.floor((value * options.bins) / 256)]! += count;
      });
      return [name, bins];
    }),
  );
  return {
    mode: options.mode,
    bins: options.bins,
    pixels: info.width * info.height,
    channels,
  };
}

type RawComparison = {
  result: CompareResult;
  difference: Buffer;
};

async function normalizedRaw(
  opened: OpenedImage,
  width: number,
  height: number,
  includeAlpha: boolean,
): Promise<{ data: Buffer; channels: number }> {
  let pipeline = opened.image.clone().toColourspace("srgb").resize({
    width,
    height,
    fit: "fill",
    kernel: "lanczos3",
  });
  pipeline = includeAlpha ? pipeline.ensureAlpha() : pipeline.removeAlpha();
  const { data, info } = await pipeline
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, channels: info.channels };
}

async function compareRaw(
  first: Buffer,
  second: Buffer,
  options: CompareOptions,
): Promise<RawComparison> {
  const [firstImage, secondImage] = await Promise.all([
    openStillImage(first),
    openStillImage(second),
  ]);
  let width = firstImage.width;
  let height = firstImage.height;
  if (
    firstImage.width !== secondImage.width ||
    firstImage.height !== secondImage.height
  ) {
    switch (options.resize) {
      case "error":
        throw new DomainError(
          "DIMENSION_MISMATCH",
          "Compared images must have equal dimensions unless a resize policy is selected.",
          422,
        );
      case "first":
        break;
      case "smallest":
        width = Math.min(firstImage.width, secondImage.width);
        height = Math.min(firstImage.height, secondImage.height);
        break;
      case "largest":
        width = Math.max(firstImage.width, secondImage.width);
        height = Math.max(firstImage.height, secondImage.height);
        break;
    }
  }
  enforceOutputDimensions(width, height);
  const [left, right] = await Promise.all([
    normalizedRaw(firstImage, width, height, options.includeAlpha),
    normalizedRaw(secondImage, width, height, options.includeAlpha),
  ]);
  const channels = Math.min(left.channels, right.channels);
  const pixels = width * height;
  const difference = Buffer.allocUnsafe(pixels * channels);
  let absoluteSum = 0;
  let squaresSum = 0;
  let differingPixels = 0;
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    let differs = false;
    for (let channel = 0; channel < channels; channel += 1) {
      const offset = pixel * channels + channel;
      const delta = Math.abs(
        (left.data[offset] ?? 0) - (right.data[offset] ?? 0),
      );
      absoluteSum += delta;
      squaresSum += delta * delta;
      if (delta > options.threshold) differs = true;
      const intensity = Math.min(255, Math.round(delta * options.amplify));
      if (channel === 3) {
        // The diff itself is opaque. Show alpha differences in the RGB channels.
        for (let i = offset - 3; i < offset; i++) {
          difference[i] = Math.max(difference[i]!, intensity);
        }
        difference[offset] = 255;
      } else {
        difference[offset] = intensity;
      }
    }
    if (differs) differingPixels += 1;
  }
  const samples = pixels * channels;
  return {
    result: {
      width,
      height,
      channels,
      mae: samples === 0 ? 0 : absoluteSum / samples,
      rmse: samples === 0 ? 0 : Math.sqrt(squaresSum / samples),
      differingPixels,
      differingPixelPercentage:
        pixels === 0 ? 0 : (differingPixels / pixels) * 100,
      threshold: options.threshold,
    },
    difference,
  };
}

export async function compareImages(
  first: Buffer,
  second: Buffer,
  options: CompareOptions,
): Promise<CompareResult> {
  return (await compareRaw(first, second, options)).result;
}

export async function compareDifference(
  first: Buffer,
  second: Buffer,
  options: CompareOptions,
): Promise<ImageExecutionResult> {
  const compared = await compareRaw(first, second, options);
  const pipeline = sharp(compared.difference, {
    raw: {
      width: compared.result.width,
      height: compared.result.height,
      channels: compared.result.channels as 3 | 4,
    },
  });
  return encodeImage(pipeline, "png", "difference.png", { metadata: "strip" });
}
