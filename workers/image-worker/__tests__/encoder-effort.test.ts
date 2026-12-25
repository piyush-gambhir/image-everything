import type { ToolId } from "@image-everything/contracts";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { executeRoute } from "../src/core/execute";
import { getCapabilities } from "../src/core/runtime";

const prototype = sharp.prototype as sharp.Sharp;
let small: Buffer;
let large: Buffer;

const blank = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#336699" } })
    .jpeg()
    .toBuffer();

async function efforts(
  format: "avif" | "webp" | "png" | "gif",
  route: ToolId,
  buffer: Buffer,
  options: unknown,
) {
  const encoder = vi.spyOn(prototype, format);
  await executeRoute(
    route,
    [{ fieldName: "file", filename: "a.jpg", buffer }],
    options,
  );
  return encoder.mock.calls.map(([settings]) => settings?.effort);
}

beforeAll(async () => {
  // Codec probes encode too, so finish them before counting.
  await getCapabilities();
  small = await blank(200, 100);
  large = await blank(2500, 1700);
});
afterEach(() => vi.restoreAllMocks());

describe("encoder effort", () => {
  it("lowers the AVIF default for large images only", async () => {
    const options = { format: "avif" };
    expect(await efforts("avif", "convert", small, options)).toEqual([3]);
    vi.restoreAllMocks();
    expect(await efforts("avif", "convert", large, options)).toEqual([0]);
    vi.restoreAllMocks();
    expect(
      await efforts("avif", "process", large, { steps: [], output: options }),
    ).toEqual([0]);
  });

  it("honours an explicit AVIF effort at any size", async () => {
    const options = { format: "avif", effort: 1 };
    expect(await efforts("avif", "compress", large, options)).toEqual([1]);
    vi.restoreAllMocks();
    expect(
      await efforts("avif", "convert", small, { ...options, effort: 4 }),
    ).toEqual([4]);
  });

  it("sizes responsive AVIF variants by their output", async () => {
    expect(
      await efforts("avif", "responsive", large, {
        widths: [64, 2500],
        formats: ["avif"],
      }),
    ).toEqual([3, 0]);
  });

  it("counts every compress-to-size attempt towards the limit", async () => {
    const megapixel = await blank(1000, 1000);
    const options = { format: "avif", targetBytes: 1_000_000 };
    const search = await efforts("avif", "compress-to-size", megapixel, {
      ...options,
      maxIterations: 8,
    });
    expect(new Set(search)).toEqual(new Set([0]));
    vi.restoreAllMocks();
    expect(
      await efforts("avif", "compress-to-size", megapixel, {
        ...options,
        maxIterations: 1,
      }),
    ).toEqual([3]);
  });

  it.each(["webp", "png", "gif"] as const)(
    "keeps the %s default at 4",
    async (format) => {
      expect(await efforts(format, "convert", large, { format })).toEqual([4]);
    },
  );
});
