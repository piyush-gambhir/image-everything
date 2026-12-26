import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";

import { executeRoute } from "../src/core/execute";

const WIDTH = 320;
const HEIGHT = 240;

function texture(): Buffer {
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 3);
  for (let index = 0; index < pixels.length; index += 1) {
    const x = Math.floor(index / 3) % WIDTH;
    const y = Math.floor(index / 3 / WIDTH);
    pixels[index] = 128 + 90 * Math.sin((x * y) / 900 + (index % 3));
  }
  return pixels;
}

const raw = () =>
  sharp(texture(), { raw: { width: WIDTH, height: HEIGHT, channels: 3 } });
const decode = (body: Buffer) => sharp(body).raw().toBuffer();

async function run(
  routeId: "convert" | "compress" | "compress-to-size",
  options: object,
) {
  const result = await executeRoute(
    routeId,
    [
      {
        fieldName: "file",
        filename: "texture.png",
        buffer: await raw().png().toBuffer(),
      },
    ],
    { format: "jpeg", ...options },
  );
  if (result.kind !== "image") throw new Error("Expected image result");
  return result;
}

describe("JPEG scan layout", () => {
  let fixed: Buffer;
  let optimised: Buffer;

  beforeAll(async () => {
    fixed = await raw()
      .jpeg({ mozjpeg: true, optimiseScans: false })
      .toBuffer();
    optimised = await raw().jpeg({ mozjpeg: true }).toBuffer();
    expect(fixed.equals(optimised)).toBe(false);
  });

  it("skips the scan search on a route without a mozjpeg option", async () => {
    const { body } = await run("convert", {});

    expect(body.equals(fixed)).toBe(true);
    expect((await decode(body)).equals(await decode(optimised))).toBe(true);
    expect((await sharp(body).metadata()).isProgressive).toBe(true);
  });

  it("keeps the scan search on compress", async () => {
    expect((await run("compress", {})).body.equals(optimised)).toBe(true);
  });

  it("keeps mozjpeg: false as a plain baseline JPEG", async () => {
    const { body } = await run("compress", { mozjpeg: false });

    expect(body.equals(await raw().jpeg().toBuffer())).toBe(true);
    expect((await sharp(body).metadata()).isProgressive).toBe(false);
  });

  it("keeps the scan search on compress-to-size", async () => {
    const result = await run("compress-to-size", { targetBytes: 1_000_000 });
    const quality = Number(result.headers?.["x-image-output-quality"]);
    const expected = await raw().jpeg({ mozjpeg: true, quality }).toBuffer();

    expect(result.body.equals(expected)).toBe(true);
  });
});
