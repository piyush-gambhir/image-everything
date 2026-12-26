import { once } from "node:events";
import {
  createServer,
  request as httpRequest,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";

import { Logger, type INestApplication } from "@nestjs/common";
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
import { ClientDisconnectedError } from "@/shared/client-disconnected";
import { ProblemFilter } from "@/shared/problem.filter";
import { ImageWorkerClient } from "@/worker/image-worker.client";

describe("public client disconnects", () => {
  // The fake worker answers only when a test tells it to.
  const jobs: { response: ServerResponse; closed: Promise<unknown> }[] = [];
  const worker = createServer((request, response) => {
    request.resume();
    jobs.push({ response, closed: once(response, "close") });
  });
  // Nest binds the filter while it creates the app, so spy on it before that.
  const handled = vi.spyOn(ProblemFilter.prototype, "catch");
  const logged = vi.spyOn(Logger.prototype, "error");
  let app: INestApplication;
  let port: number;

  beforeAll(async () => {
    worker.listen(0, "127.0.0.1");
    await once(worker, "listening");
    app = await createApp({ logger: false });
    await app.listen(0, "127.0.0.1");
    port = (app.getHttpServer().address() as AddressInfo).port;
  });
  beforeEach(() => {
    jobs.length = 0;
    handled.mockClear();
    logged.mockClear();
    vi.stubEnv(
      "IMAGE_WORKER_URL",
      `http://127.0.0.1:${(worker.address() as AddressInfo).port}`,
    );
    vi.stubEnv("IMAGE_WORKER_TOKEN", "disconnect-test-token");
    vi.stubEnv("API_KEY", "disconnect-public-key");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  afterAll(async () => {
    await app?.close();
    worker.closeAllConnections();
    worker.close();
    vi.restoreAllMocks();
  });

  async function upload(path: string, options: unknown) {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array([1])]), "fixture.png");
    form.append("options", JSON.stringify(options));
    const encoded = new Response(form);
    const body = Buffer.from(await encoded.arrayBuffer());
    const request = httpRequest({
      host: "127.0.0.1",
      port,
      path,
      method: "POST",
      headers: {
        authorization: "Bearer disconnect-public-key",
        "content-type": encoded.headers.get("content-type")!,
        "content-length": body.length,
      },
    });
    request.on("error", () => {});
    return { request, body };
  }

  async function quietFailure(): Promise<unknown> {
    await vi.waitFor(() => expect(handled).toHaveBeenCalledTimes(1));
    const [error, host] = handled.mock.calls[0]!;
    const response = host.switchToHttp().getResponse<ServerResponse>();
    expect(response.writableEnded).toBe(false);
    expect(logged).not.toHaveBeenCalled();
    return error;
  }

  it.each([
    ["/api/v2/images/convert", { format: "png" }],
    ["/api/v1/images/convert", { targetFormat: "png" }],
  ])("aborts the worker job behind %s", async (path, options) => {
    const abandoned = await upload(path, options);
    abandoned.request.end(abandoned.body);
    await vi.waitFor(() => expect(jobs).toHaveLength(1));
    abandoned.request.destroy();
    await jobs[0]!.closed;
    expect(jobs[0]!.response.writableEnded).toBe(false);
    expect(await quietFailure()).toBeInstanceOf(ClientDisconnectedError);

    const next = await upload(path, options);
    next.request.end(next.body);
    await vi.waitFor(() => expect(jobs).toHaveLength(2));
    jobs[1]!.response.writeHead(200, { "content-type": "image/png" });
    jobs[1]!.response.end("pixels");
    const [response] = await once(next.request, "response");
    response.resume();
    expect(response.statusCode).toBe(200);
  });

  it("stays quiet and starts no job when the upload is cut off", async () => {
    const received = once(app.getHttpServer(), "request");
    const { request, body } = await upload("/api/v2/images/convert", {
      format: "png",
    });
    request.write(body.subarray(0, body.length - 10));
    await received;
    request.destroy();
    await quietFailure();
    expect(jobs).toHaveLength(0);
  });

  it("does not report a client abort as a timeout or an unavailable worker", async () => {
    await expect(
      new ImageWorkerClient().execute({
        route: "convert",
        uploads: [],
        signal: AbortSignal.abort(),
      }),
    ).rejects.toBeInstanceOf(ClientDisconnectedError);
  });
});
