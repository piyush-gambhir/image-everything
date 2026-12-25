import {
  CompressToSizeOptionsSchema,
  type CompressToSizeOptions,
} from "@image-everything/contracts";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { compressImageToSize } from "../src/core/operations";
import type { encodeImage } from "../src/core/output";

const { encoded, size } = vi.hoisted(() => ({
  encoded: [] as number[],
  size: { of: (quality: number): number => quality },
}));

// Sizes come from a curve, so the test counts encodes without doing them.
vi.mock("../src/core/output", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  encodeImage: vi.fn<typeof encodeImage>(
    async (_image, format, filename, options) => {
      const quality = options?.quality ?? 0;
      encoded.push(quality);
      return {
        kind: "image",
        body: Buffer.alloc(0),
        format,
        contentType: `image/${format}`,
        filename,
        width: 1,
        height: 1,
        bytes: size.of(quality),
      };
    },
  ),
}));

/** The plain bisection this route used for every image. */
function bisect(options: CompressToSizeOptions) {
  let low = options.minQuality;
  let high = options.maxQuality;
  let best: number | undefined;
  let encodes = 0;
  while (encodes < options.maxIterations && low <= high) {
    const quality = Math.floor((low + high) / 2);
    const bytes = size.of(quality);
    encodes += 1;
    if (bytes <= options.targetBytes) {
      best = quality;
      const enough = options.targetBytes * (1 - options.tolerancePercent / 100);
      if (bytes >= Math.floor(enough)) break;
      low = quality + 1;
    } else high = quality - 1;
  }
  return { best, encodes };
}

describe("compress-to-size search", () => {
  let large: Buffer;
  let small: Buffer;
  const blank = (width: number, height: number) =>
    sharp({ create: { width, height, channels: 3, background: "#888" } })
      .png()
      .toBuffer();

  beforeAll(async () => {
    [large, small] = await Promise.all([blank(1250, 800), blank(1249, 800)]);
  });
  beforeEach(() => {
    // Shaped like a photo: steep at both ends of the quality range.
    size.of = (quality) =>
      Math.round(
        250_000 *
          Math.exp(0.018 * (quality - 20) + 2e-6 * Math.abs(quality - 45) ** 3),
      );
  });

  async function run(input: Buffer, overrides: object) {
    const options = CompressToSizeOptionsSchema.parse(overrides);
    encoded.length = 0;
    const quality = await compressImageToSize(input, "a.png", options).then(
      (result) => Number(result.headers?.["x-image-output-quality"]),
      (error: { code: string }) => {
        expect(error.code).toBe("TARGET_SIZE_UNREACHABLE");
        return undefined;
      },
    );
    return { quality, encodes: encoded.length, before: bisect(options) };
  }

  it("settles targets outside the quality range in two encodes", async () => {
    const above = await run(large, { targetBytes: 5_000_000 });
    expect(above).toMatchObject({ quality: 95, encodes: 2 });
    const unreachable = await run(large, { targetBytes: 100_000 });
    expect(unreachable).toMatchObject({ quality: undefined, encodes: 2 });
  });

  it("finds the same quality as bisection at zero tolerance, in no more encodes", async () => {
    let total = 0;
    let totalBefore = 0;
    for (let target = 150_000; target < 2_500_000; target *= 1.03) {
      const result = await run(large, {
        targetBytes: Math.round(target),
        tolerancePercent: 0,
      });
      expect(result.quality).toBe(result.before.best);
      expect(result.encodes).toBeLessThanOrEqual(result.before.encodes);
      total += result.encodes;
      totalBefore += result.before.encodes;
    }
    expect(total).toBeLessThan(totalBefore * 0.7);
  });

  it("keeps the verdict and encode limit for every maxIterations", async () => {
    for (let maxIterations = 1; maxIterations <= 12; maxIterations += 1) {
      for (let target = 150_000; target < 2_500_000; target *= 1.2) {
        const { quality, encodes, before } = await run(large, {
          targetBytes: Math.round(target),
          maxIterations,
        });
        expect(quality === undefined).toBe(before.best === undefined);
        expect(encodes).toBeLessThanOrEqual(maxIterations);
      }
    }
  });

  it("tries the minimum quality before calling a target unreachable", async () => {
    // Nearly flat, then a cliff: every prediction points the wrong way.
    size.of = (quality) => (quality > 20 ? 500_000 + quality : 90_000);
    const result = await run(large, { targetBytes: 499_000, maxIterations: 7 });
    expect(result.quality).toBe(20);
    expect(result.encodes).toBeLessThanOrEqual(7);
  });

  it("keeps plain bisection for near-blank images", async () => {
    // Sizes that do not grow steadily: only bisection's own steps find a fit.
    size.of = (quality) => (quality === 38 ? 4_000 : 5_000);
    const result = await run(large, { targetBytes: 4_500, maxQuality: 94 });
    expect(result.quality).toBe(38);
    expect(result.encodes).toBe(result.before.encodes);
  });

  it.each([
    ["AVIF", () => large, "avif"],
    ["images under one megapixel", () => small, "jpeg"],
  ])("keeps plain bisection for %s", async (_name, input, format) => {
    const result = await run(input(), { targetBytes: 5_000_000, format });
    expect(result.quality).toBe(result.before.best);
    expect(result.encodes).toBe(result.before.encodes);
  });
});
