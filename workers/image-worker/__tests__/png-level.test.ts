import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";

import { executeRoute } from "../src/core/execute";
import { applyEncoder } from "../src/core/output";

const WIDTH = 320;
const HEIGHT = 240;

function flatGraphic(): Buffer {
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 3, 0xf5);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if ((x * 7 + (y >> 3) * 13) % 31 < 4 && y % 8 < 5) {
        pixels.fill((x * y) % 97, (y * WIDTH + x) * 3, (y * WIDTH + x) * 3 + 3);
      }
    }
  }
  return pixels;
}

const pixels = flatGraphic();
const raw = () =>
  sharp(pixels, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } });
const encode = (options?: Parameters<typeof applyEncoder>[2]) =>
  applyEncoder(raw(), "png", options).toBuffer();
const decode = (body: Buffer) => sharp(body).raw().toBuffer();

async function run(routeId: "crop" | "compress" | "convert", options: object) {
  const result = await executeRoute(
    routeId,
    [
      {
        fieldName: "file",
        filename: "graphic.png",
        buffer: await raw().png().toBuffer(),
      },
    ],
    options,
  );
  if (result.kind !== "image") throw new Error("Expected image result");
  return result.body;
}

describe("PNG compression level", () => {
  let level7: Buffer;
  let level9: Buffer;

  beforeAll(async () => {
    level7 = await raw().png({ compressionLevel: 7 }).toBuffer();
    level9 = await raw().png({ compressionLevel: 9 }).toBuffer();
    expect(level7.equals(level9)).toBe(false);
  });

  it("falls back to level 7 without changing pixels", async () => {
    const body = await encode();

    expect(body.equals(level7)).toBe(true);
    expect((await decode(body)).equals(pixels)).toBe(true);
  });

  it("uses the fallback on a route without encoder options", async () => {
    const body = await run("crop", {
      mode: "rectangle",
      left: 0,
      top: 0,
      width: WIDTH,
      height: HEIGHT,
    });

    expect(body.equals(level7)).toBe(true);
    expect((await decode(body)).equals(pixels)).toBe(true);
  });

  it("honours an explicit level", async () => {
    expect((await encode({ compressionLevel: 9 })).equals(level9)).toBe(true);
    expect((await encode({ compressionLevel: 0 })).length).toBeGreaterThan(
      pixels.length,
    );
  });

  it("keeps the contract default of 9 on compress and convert", async () => {
    const compressed = await run("compress", { format: "png", lossless: true });
    const converted = await run("convert", { format: "png", lossless: true });

    expect(compressed.equals(level9)).toBe(true);
    expect(converted.equals(level9)).toBe(true);
  });
});
