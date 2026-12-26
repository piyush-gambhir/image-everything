import { once } from "node:events";
import { createServer, ServerResponse } from "node:http";
import { connect, type AddressInfo, type Socket } from "node:net";

import type { INestApplication } from "@nestjs/common";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createApp } from "@/app";
import { ImageWorkerClient } from "@/worker/image-worker.client";

const DEADLINE_MS = 300;
// More than the kernel buffers between the worker and the client can hold.
const RESULT_BYTES = 48 * 1024 * 1024;
const SMALL_BYTES = 1024 * 1024;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("slow downloads", () => {
  let app: INestApplication;
  let port: number;
  let workerClosed: Promise<unknown>;
  let respond: () => void;
  let hold = false;
  const sockets = new Set<Socket>();
  const worker = createServer((request, response) => {
    request.resume();
    workerClosed = once(response, "close");
    respond = () => {
      const size = request.url === "/v2/convert" ? RESULT_BYTES : SMALL_BYTES;
      response.writeHead(200, {
        "content-type": "image/png",
        "content-length": size,
      });
      if (request.url === "/v2/half") response.write(Buffer.alloc(size / 2));
      else response.end(Buffer.alloc(size));
    };
    if (!hold) respond();
  });

  beforeAll(async () => {
    worker.listen(0, "127.0.0.1");
    await once(worker, "listening");
    app = await createApp({ logger: false });
    await app.listen(0, "127.0.0.1");
    port = (app.getHttpServer().address() as AddressInfo).port;
  });
  beforeEach(() => {
    hold = false;
    vi.stubEnv(
      "IMAGE_WORKER_URL",
      `http://127.0.0.1:${(worker.address() as AddressInfo).port}`,
    );
    vi.stubEnv("IMAGE_WORKER_TOKEN", "slow-test-token");
    vi.stubEnv("API_KEY", "slow-public-key");
  });
  afterEach(() => {
    for (const socket of sockets) socket.destroy();
    sockets.clear();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });
  afterAll(async () => {
    await app?.close();
    worker.closeAllConnections();
    worker.close();
  });

  const execute = (route: string) =>
    new ImageWorkerClient().execute({ route, uploads: [] });

  async function openDownload(): Promise<Socket> {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array([1])]), "fixture.png");
    form.append("options", JSON.stringify({ format: "png" }));
    const encoded = new Response(form);
    const body = Buffer.from(await encoded.arrayBuffer());
    const socket = connect(port, "127.0.0.1");
    sockets.add(socket);
    socket.on("error", () => {});
    socket.write(
      [
        "POST /api/v2/images/convert HTTP/1.1",
        "Host: localhost",
        "Connection: close",
        "Authorization: Bearer slow-public-key",
        `Content-Type: ${encoded.headers.get("content-type")}`,
        `Content-Length: ${body.length}`,
        "\r\n",
      ].join("\r\n"),
    );
    socket.write(body);
    return socket;
  }

  it("does not charge the consumer's pauses to the worker deadline", async () => {
    vi.stubEnv("IMAGE_WORKER_DEADLINE_MS", String(DEADLINE_MS));
    const response = await execute("small");
    const reader = response.body!.getReader();
    let received = (await reader.read()).value!.length;
    await pause(DEADLINE_MS * 2);
    for (let next; !(next = await reader.read()).done;) {
      received += next.value.length;
    }
    expect(received).toBe(SMALL_BYTES);
  });

  it("still charges a stalled worker after the consumer has paused", async () => {
    vi.stubEnv("IMAGE_WORKER_DEADLINE_MS", String(DEADLINE_MS));
    const response = await execute("half");
    const reader = response.body!.getReader();
    await reader.read();
    await pause(DEADLINE_MS * 2);
    await expect(
      (async () => {
        while (!(await reader.read()).done);
      })(),
    ).rejects.toMatchObject({ problem: { code: "EXECUTION_TIMEOUT" } });
    await workerClosed;
  });

  it("drops a client that stops reading", async () => {
    const setTimeout = ServerResponse.prototype.setTimeout;
    const limit = vi
      .spyOn(ServerResponse.prototype, "setTimeout")
      .mockImplementation(function (this: ServerResponse) {
        return setTimeout.call(this, 200);
      });
    const socket = await openDownload();
    await once(socket, "data");
    socket.pause();
    await workerClosed;
    expect(limit).toHaveBeenCalledExactlyOnceWith(60_000);
  });

  it("releases the result at once when the client left during the job", async () => {
    hold = true;
    const received = once(worker, "request");
    const closed = new Promise((resolve) =>
      app
        .getHttpServer()
        .once("request", (_: unknown, response: ServerResponse) =>
          response.once("close", resolve),
        ),
    );
    const socket = await openDownload();
    await received;
    socket.destroy();
    await closed;
    respond();
    await workerClosed;
  });
});
