import { once } from "node:events";
import { Agent, request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";

import sharp, { type Sharp } from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCapabilities } from "../src/core/runtime";
import { createImageWorkerServer } from "../src/http/server";
import { getFixtures } from "./fixtures";

vi.mock("@image-everything/contracts", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@image-everything/contracts")>();
  return { ...actual, LIMITS: { ...actual.LIMITS, deadlineMs: 2_000 } };
});

const FILES = 6;
const headers = { authorization: "Bearer cancellation-test-token" };
const servers: ReturnType<typeof createImageWorkerServer>[] = [];
let encodes = 0;
let holdFirstEncode: Promise<void> | undefined;
let firstEncodeStarted: () => void;

beforeEach(async () => {
  // The capability probe encodes too, so finish it before counting.
  await getCapabilities();
  encodes = 0;
  holdFirstEncode = undefined;
  const webp = sharp.prototype.webp;
  vi.spyOn(sharp.prototype, "webp").mockImplementation(function (
    this: Sharp,
    options,
  ) {
    const pipeline = webp.call(this, options);
    encodes += 1;
    if (encodes === 1 && holdFirstEncode) {
      const hold = holdFirstEncode;
      const toBuffer = pipeline.toBuffer.bind(pipeline) as (
        options: unknown,
      ) => Promise<never>;
      pipeline.toBuffer = async (output?: unknown) => {
        firstEncodeStarted();
        await hold;
        return toBuffer(output);
      };
    }
    return pipeline;
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) {
    server.close();
    server.closeAllConnections();
    await once(server, "close");
  }
});

async function start() {
  const server = createImageWorkerServer({
    token: "cancellation-test-token",
    maxConcurrentRequests: 1,
  });
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as AddressInfo).port;
  return { server, origin: `http://127.0.0.1:${port}` };
}

function holdEncode() {
  let release!: () => void;
  holdFirstEncode = new Promise((resolve) => (release = resolve));
  const started = new Promise<void>((resolve) => {
    firstEncodeStarted = resolve;
  });
  return { started, release };
}

async function batch(): Promise<FormData> {
  const { baseJpeg } = await getFixtures();
  const form = new FormData();
  for (let index = 0; index < FILES; index += 1) {
    form.append("files", new Blob([new Uint8Array(baseJpeg)]), "photo.jpg");
  }
  form.append(
    "options",
    JSON.stringify({
      pipeline: { version: 1, steps: [], output: { format: "webp" } },
      continueOnError: true,
    }),
  );
  return form;
}

async function probe(origin: string): Promise<number> {
  const response = await fetch(`${origin}/v2/metadata`, {
    method: "POST",
    headers,
  });
  await response.arrayBuffer();
  return response.status;
}

// 503 while the only slot is taken; 400 (no multipart body) once it is free.
const slotIsFree = (origin: string) =>
  vi.waitFor(async () => expect(await probe(origin)).toBe(400));

describe("abandoned jobs", () => {
  it("stops a batch after a disconnect and frees the slot once work stops", async () => {
    const { server, origin } = await start();
    const { started, release } = holdEncode();
    const closed = new Promise<void>((resolve) => {
      server.once("request", (_request, response) =>
        response.once("close", resolve),
      );
    });
    const client = new AbortController();
    const abandoned = fetch(`${origin}/v2/batch`, {
      method: "POST",
      headers,
      body: await batch(),
      signal: client.signal,
    });
    const rejected = expect(abandoned).rejects.toThrow();
    await started;
    client.abort();
    await rejected;
    await closed;

    expect(await probe(origin)).toBe(503);
    release();
    await slotIsFree(origin);
    expect(encodes).toBe(1);
  });

  it("stops a batch after its deadline and frees the slot once work stops", async () => {
    const { origin } = await start();
    const { release } = holdEncode();
    const response = await fetch(`${origin}/v2/batch`, {
      method: "POST",
      headers,
      body: await batch(),
    });
    expect(response.status).toBe(504);
    expect(await response.json()).toMatchObject({ code: "EXECUTION_TIMEOUT" });

    expect(await probe(origin)).toBe(503);
    release();
    await slotIsFree(origin);
    expect(encodes).toBe(1);
  });

  it("completes consecutive jobs that share one connection", async () => {
    const { server, origin } = await start();
    let connections = 0;
    server.on("connection", () => (connections += 1));
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    const encoded = new Response(await batch());
    const body = Buffer.from(await encoded.arrayBuffer());
    for (let job = 1; job <= 2; job += 1) {
      const request = httpRequest(`${origin}/v2/batch`, {
        method: "POST",
        agent,
        headers: {
          ...headers,
          "content-type": encoded.headers.get("content-type")!,
        },
      });
      request.end(body);
      const [response] = await once(request, "response");
      response.resume();
      await once(response, "end");
      expect(response.statusCode).toBe(200);
      expect(response.headers["x-image-output-files"]).toBe(String(FILES + 1));
      expect(encodes).toBe(FILES * job);
    }
    expect(connections).toBe(1);
    agent.destroy();
  });
});
