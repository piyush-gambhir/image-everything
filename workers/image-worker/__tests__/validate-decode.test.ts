import sharp, { type Sharp } from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { imageToBase64, validateImage } from "../src/core/codecs";
import { HEIC_PROBE_FIXTURE } from "../src/core/heic-probe-fixture";
import { getCapabilities } from "../src/core/runtime";
import { getFixtures } from "./fixtures";

const encoders: Record<string, (image: Sharp) => Sharp> = {
  "baseline JPEG": (image) => image.jpeg(),
  "progressive JPEG": (image) => image.jpeg({ progressive: true }),
  "CMYK JPEG": (image) => image.toColourspace("cmyk").jpeg(),
  "grayscale JPEG": (image) => image.greyscale().jpeg(),
  PNG: (image) => image.png(),
  "interlaced PNG": (image) => image.png({ progressive: true }),
  "16-bit PNG": (image) => image.toColourspace("rgb16").png(),
  "lossy WebP": (image) => image.webp(),
  "lossless WebP": (image) => image.webp({ lossless: true }),
  AVIF: (image) => image.avif({ effort: 0 }),
  GIF: (image) => image.gif(),
  "strip TIFF": (image) => image.tiff({ compression: "lzw" }),
  "tile TIFF": (image) => image.tiff({ compression: "deflate", tile: true }),
};

describe("image validation decode", () => {
  beforeAll(async () => {
    await getCapabilities();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(Object.entries(encoders))(
    "accepts a whole %s and rejects a truncated one",
    async (_name, encode) => {
      const { basePng, width, height } = await getFixtures();
      const whole = await encode(sharp(basePng).removeAlpha()).toBuffer();
      await expect(validateImage(whole)).resolves.toMatchObject({
        valid: true,
        width,
        height,
        bytes: whole.length,
      });
      await expect(
        validateImage(whole.subarray(0, Math.floor(whole.length * 0.7))),
      ).rejects.toMatchObject({ code: "CORRUPT_INPUT", status: 422 });
    },
  );

  it("decodes once without computing statistics", async () => {
    const { baseJpeg } = await getFixtures();
    const stats = vi.spyOn(sharp.prototype, "stats");
    const decode = vi.spyOn(sharp.prototype, "toBuffer");
    await validateImage(baseJpeg);
    await imageToBase64(baseJpeg, { dataUrl: false });
    expect(stats).not.toHaveBeenCalled();
    expect(decode).toHaveBeenCalledTimes(2);
  });

  it("does not read HEIC pixels again after they were decoded on open", async () => {
    const decode = vi.spyOn(sharp.prototype, "toBuffer");
    await expect(validateImage(HEIC_PROBE_FIXTURE)).resolves.toMatchObject({
      valid: true,
      format: "heic",
      width: 64,
      height: 48,
    });
    expect(decode).not.toHaveBeenCalled();
  });

  it("reports a decode timeout as EXECUTION_TIMEOUT", async () => {
    const { baseJpeg } = await getFixtures();
    vi.spyOn(sharp.prototype, "toBuffer").mockRejectedValue(
      new Error("timeout: 42% complete"),
    );
    await expect(validateImage(baseJpeg)).rejects.toMatchObject({
      code: "EXECUTION_TIMEOUT",
      status: 504,
    });
  });
});
