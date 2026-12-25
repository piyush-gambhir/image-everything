import { MetadataOptionsSchema } from "@image-everything/contracts";
import heicDecode from "heic-decode";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { HEIC_PROBE_FIXTURE } from "../src/core/heic-probe-fixture";
import { openStillImage } from "../src/core/input";
import { inspectMetadata } from "../src/core/metadata";
import { getCapabilities } from "../src/core/runtime";

const options = MetadataOptionsSchema.parse({
  includeRaw: true,
  includeGps: true,
});

/** Counts pixel decodes and container releases of the real HEIC decoder. */
function spyOnDecoder() {
  const calls = { decode: 0, dispose: 0 };
  const all = heicDecode.all;
  vi.spyOn(heicDecode, "all").mockImplementation(async (input) => {
    const images = await all(input);
    const counted = images.map((image) => ({
      ...image,
      decode: () => {
        calls.decode += 1;
        return image.decode();
      },
    }));
    return Object.assign(counted, {
      dispose: () => {
        calls.dispose += 1;
        images.dispose();
      },
    });
  });
  return calls;
}

describe("HEIC metadata inspection", () => {
  beforeAll(async () => {
    // The capability probe decodes a HEIC once per process.
    await getCapabilities();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports the decoded image's metadata without decoding pixels", async () => {
    const { format, width, height, metadata } =
      await openStillImage(HEIC_PROBE_FIXTURE);
    const calls = spyOnDecoder();

    const result = await inspectMetadata(HEIC_PROBE_FIXTURE, options);

    expect(calls).toEqual({ decode: 0, dispose: 1 });
    expect(result).toMatchObject({
      format,
      width,
      height,
      pages: metadata.pages ?? 1,
      channels: metadata.channels ?? null,
      hasAlpha: metadata.hasAlpha ?? null,
      density: metadata.density ?? null,
      orientation: metadata.orientation ?? null,
      bytes: HEIC_PROBE_FIXTURE.length,
      space: metadata.space ?? null,
      isProgressive: metadata.isProgressive ?? null,
      hasProfile: metadata.hasProfile ?? null,
    });
  });

  it("still rejects a HEIC whose container cannot be parsed", async () => {
    await expect(
      inspectMetadata(HEIC_PROBE_FIXTURE.subarray(0, 100), options),
    ).rejects.toMatchObject({ code: "CORRUPT_INPUT", status: 422 });
  });
});
