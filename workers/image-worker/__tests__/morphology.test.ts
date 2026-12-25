import { randomBytes } from "node:crypto";

import { LIMITS } from "@image-everything/contracts";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

import { executeEffect } from "../src/core/effects";

const yields = vi.hoisted(() => ({ count: 0 }));
vi.mock("node:timers/promises", async (importOriginal) => {
  const timers = await importOriginal<typeof import("node:timers/promises")>();
  return {
    ...timers,
    setImmediate: () => {
      yields.count += 1;
      return timers.setImmediate();
    },
  };
});

type Mode = "dilate" | "erode";

/** Straightforward max/min over the window, clipped at the image edges. */
function reference(
  input: Buffer,
  width: number,
  height: number,
  radius: number,
  mode: Mode,
): Buffer {
  const pick = mode === "dilate" ? Math.max : Math.min;
  const output = Buffer.from(input);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (let channel = 0; channel < 3; channel += 1) {
        const offset = (y * width + x) * 4 + channel;
        let value = input[offset];
        const bottom = Math.min(height - 1, y + radius);
        const right = Math.min(width - 1, x + radius);
        for (let row = Math.max(0, y - radius); row <= bottom; row += 1) {
          for (let col = Math.max(0, x - radius); col <= right; col += 1) {
            value = pick(value, input[(row * width + col) * 4 + channel]);
          }
        }
        output[offset] = value;
      }
    }
  }
  return output;
}

function png(data: Buffer, width: number, height: number): Promise<Buffer> {
  return sharp(data, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 0 })
    .toBuffer();
}

async function run(input: Buffer, radius: number, mode: Mode): Promise<Buffer> {
  const { body } = await executeEffect("morphology", input, "input.png", {
    mode,
    radius,
  });
  return sharp(body).raw().toBuffer();
}

describe("morphology", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each<Mode>(["dilate", "erode"])(
    "%s matches a direct window scan at every radius and awkward size",
    async (mode) => {
      const sizes = [
        [1, 1],
        [1, 23],
        [23, 1],
        [2, 7],
        [10, 11],
        [21, 20],
        [37, 29],
      ];
      for (const [width, height] of sizes) {
        const data = randomBytes(width * height * 4);
        const input = await png(data, width, height);
        for (let radius = 1; radius <= 10; radius += 1) {
          const expected = reference(data, width, height, radius, mode);
          const actual = await run(input, radius, mode);
          expect(
            actual.equals(expected),
            `${width}x${height} radius ${radius}`,
          ).toBe(true);
        }
      }
    },
  );

  it("yields between chunks and keeps concurrent jobs independent", async () => {
    const [width, height] = [800, 600];
    const data = randomBytes(width * height * 4);
    const input = await png(data, width, height);
    yields.count = 0;
    const [dilated, eroded] = await Promise.all([
      run(input, 1, "dilate"),
      run(input, 1, "erode"),
    ]);
    // Two chunks for each of the two passes, in both jobs.
    expect(yields.count).toBe(8);
    expect(dilated.equals(reference(data, width, height, 1, "dilate"))).toBe(
      true,
    );
    expect(eroded.equals(reference(data, width, height, 1, "erode"))).toBe(
      true,
    );
  });

  it("reports the execution deadline", async () => {
    const input = await png(randomBytes(16), 2, 2);
    vi.spyOn(Date, "now")
      .mockReturnValueOnce(0)
      .mockReturnValue(LIMITS.deadlineMs + 1);
    await expect(run(input, 1, "dilate")).rejects.toMatchObject({
      code: "EXECUTION_TIMEOUT",
      status: 504,
    });
  });
});
