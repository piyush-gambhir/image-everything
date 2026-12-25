import type { RouteId } from "@image-everything/contracts";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { executeRoute } from "../src/core/execute";
import { decodeHeic } from "../src/core/heic";
import { HEIC_PROBE_FIXTURE } from "../src/core/heic-probe-fixture";
import { getCapabilities } from "../src/core/runtime";
import { readZip } from "./zip";

vi.mock("../src/core/heic", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/core/heic")>();
  return { decodeHeic: vi.fn(actual.decodeHeic) };
});

const REJECTION = {
  code: "INVALID_OPERATION_COMBINATION",
  status: 422,
  message: "HEIC input requires an explicit encodable output format.",
};
const extractAlpha = {
  id: "alpha",
  op: "alpha",
  options: { action: "extract" },
};

function run(routeId: RouteId, options: unknown, buffer = HEIC_PROBE_FIXTURE) {
  const fieldName = routeId === "batch" ? "files" : "file";
  return executeRoute(
    routeId,
    [{ fieldName, filename: "photo.heic", buffer }],
    options,
  );
}

describe("HEIC input on routes that keep the source format", () => {
  beforeAll(async () => {
    // The capability probe decodes a HEIC once; keep it out of the counts.
    await getCapabilities();
  });
  beforeEach(() => {
    vi.mocked(decodeHeic).mockClear();
  });

  it.each<[RouteId, unknown]>([
    ["compress", {}],
    ["resize", { width: 32 }],
    ["quick-enhance", {}],
    ["crop", { mode: "rectangle", left: 0, top: 0, width: 8, height: 8 }],
    ["rotate", { angle: 90 }],
    ["trim", {}],
    ["extend", { top: 1, right: 1, bottom: 1, left: 1 }],
    ["alpha", { action: "remove" }],
    ["adjust", {}],
    ["normalize", { mode: "normalize" }],
    ["filter", { kind: "grayscale" }],
    ["blur-sharpen", { kind: "blur", sigma: 1 }],
    ["pixelate", { blockSize: 4 }],
    ["watermark", { kind: "text", text: "hello" }],
    ["frame", { border: 1 }],
    ["metadata-clean", {}],
    ["metadata-edit", { artist: "Someone" }],
    ["process", { steps: [] }],
    ["process", { steps: [{ ...extractAlpha, enabled: false }] }],
    ["batch", { pipeline: { steps: [] }, continueOnError: false }],
  ])("rejects %s without decoding the photo", async (routeId, options) => {
    await expect(run(routeId, options)).rejects.toMatchObject(REJECTION);
    expect(decodeHeic).not.toHaveBeenCalled();
  });

  it("reports the same problem per file in a tolerant batch", async () => {
    const result = await run("batch", { pipeline: { steps: [] } });
    if (result.kind !== "zip") throw new Error("Expected a ZIP result");
    const manifest = JSON.parse(
      readZip(result.body).get("manifest.json")!.toString(),
    );
    expect(manifest.items).toMatchObject([
      {
        status: "error",
        problem: { code: REJECTION.code, detail: REJECTION.message },
      },
    ]);
    expect(decodeHeic).not.toHaveBeenCalled();
  });

  it.each<[RouteId, unknown]>([
    ["compress", { format: "jpeg" }],
    ["convert", { format: "png" }],
    ["alpha", { action: "extract" }],
    ["process", { steps: [extractAlpha] }],
    ["process", { steps: [], output: { format: "webp" } }],
  ])("still decodes for %s with an encodable output", async (routeId, opts) => {
    await expect(run(routeId, opts)).resolves.toMatchObject({
      kind: "image",
      width: 64,
      height: 48,
    });
    expect(decodeHeic).toHaveBeenCalledTimes(1);
  });

  it("keeps earlier validation errors ahead of the source format", async () => {
    const heif = Buffer.from("\0\0\0\x18ftypmif1\0\0\0\0mif1miaf");
    await expect(
      run("resize", { width: 32 }, Buffer.alloc(0)),
    ).rejects.toMatchObject({ code: "MISSING_INPUT" });
    await expect(run("resize", { width: 32 }, heif)).rejects.toMatchObject({
      code: "CODEC_UNAVAILABLE",
    });
    await expect(run("resize", { width: -1 })).rejects.toMatchObject({
      code: "INVALID_OPTIONS",
    });
    await expect(run("watermark", { kind: "image" })).rejects.toMatchObject({
      code: "MISSING_INPUT",
    });
  });
});
