import type { HistogramResult } from "@image-everything/contracts";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

import { executeRoute } from "../src/core/execute";

type Mode = HistogramResult["mode"];

const BINS = [2, 3, 10, 100, 255, 256];
const NAMES: Record<Mode, string[]> = {
  rgb: ["red", "green", "blue"],
  rgba: ["red", "green", "blue", "alpha"],
  luminance: ["luminance"],
};

function noise(width: number, height: number) {
  const data = Buffer.alloc(width * height * 4);
  let state = 1;
  for (let index = 0; index < data.length; index += 1) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    data[index] = state >>> 24;
  }
  return sharp(data, { raw: { width, height, channels: 4 } });
}

async function histogram(buffer: Buffer, mode: Mode, bins: number) {
  const result = await executeRoute(
    "histogram",
    [{ fieldName: "file", filename: "image", buffer }],
    { mode, bins },
  );
  if (result.kind !== "json") throw new Error("Expected JSON result");
  return result.body as HistogramResult;
}

/** One bucket lookup per pixel and channel, straight from the definition. */
async function expected(buffer: Buffer, mode: Mode, bins: number) {
  const srgb = sharp(buffer).toColourspace("srgb");
  const { data, info } = await (
    mode === "rgba" ? srgb.ensureAlpha() : srgb.removeAlpha()
  )
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = NAMES[mode].map(() => Array<number>(bins).fill(0));
  for (let offset = 0; offset < data.length; offset += info.channels) {
    const [r, g, b] = [data[offset]!, data[offset + 1]!, data[offset + 2]!];
    channels.forEach((channel, index) => {
      const value =
        mode === "luminance"
          ? Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
          : data[offset + index]!;
      channel[Math.floor((value * bins) / 256)]! += 1;
    });
  }
  return {
    mode,
    bins,
    pixels: info.width * info.height,
    channels: Object.fromEntries(
      NAMES[mode].map((name, index) => [name, channels[index]]),
    ),
  };
}

describe("histogram", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["RGBA PNG", () => noise(61, 43).png()],
    ["greyscale PNG", () => noise(61, 43).removeAlpha().greyscale().png()],
    ["16-bit PNG", () => noise(61, 43).toColourspace("rgb16").png()],
    [
      "CMYK JPEG",
      () => noise(61, 43).removeAlpha().toColourspace("cmyk").jpeg(),
    ],
  ])("counts every pixel of a %s in every mode", async (_name, create) => {
    const buffer = await create().toBuffer();
    for (const mode of ["rgb", "rgba", "luminance"] as const) {
      for (const bins of BINS) {
        expect(await histogram(buffer, mode, bins)).toEqual(
          await expected(buffer, mode, bins),
        );
      }
    }
  });

  it("yields to other requests on a large image without losing pixels", async () => {
    const buffer = await noise(64, 64)
      .resize(1_100, 1_100, { kernel: "nearest" })
      .jpeg()
      .toBuffer();
    const reference = await expected(buffer, "rgb", 256);
    const yields = vi.spyOn(globalThis, "setImmediate");
    const result = await histogram(buffer, "rgb", 256);
    expect(yields).toHaveBeenCalled();
    expect(result).toEqual(reference);
  });
});
