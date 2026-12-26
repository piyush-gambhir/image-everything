import { Inject, Injectable } from "@nestjs/common";
import type { Response as ExpressResponse } from "express";

import {
  ImageWorkerClient,
  type WorkerExecution,
} from "@/worker/image-worker.client";

@Injectable()
export class ImagesService {
  constructor(
    @Inject(ImageWorkerClient) private readonly worker: ImageWorkerClient,
  ) {}

  /**
   * Runs a worker job for as long as the client is connected. Nothing is sent to
   * the client before this settles, so a close until then means it has left.
   * Afterwards sendWorkerResponse handles a disconnect during the download.
   */
  async execute(
    input: Omit<WorkerExecution, "signal">,
    client: ExpressResponse,
  ): Promise<Response> {
    const controller = new AbortController();
    const abandon = () => controller.abort();
    client.once("close", abandon);
    if (client.destroyed) abandon();
    try {
      return await this.worker.execute({ ...input, signal: controller.signal });
    } finally {
      client.off("close", abandon);
    }
  }
}
