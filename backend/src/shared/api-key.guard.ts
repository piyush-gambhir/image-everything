import { createHash, timingSafeEqual } from "node:crypto";

import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";

import { IS_PUBLIC_KEY } from "@/shared/public.decorator";

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyGuard.name);

  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const required = process.env.API_KEY;
    if (!required) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const auth = request.headers["authorization"];
    const bearerMatch =
      typeof auth === "string" ? /^Bearer\s+(\S+)$/i.exec(auth.trim()) : null;
    const provided = bearerMatch ? bearerMatch[1] : "";
    const queryKey =
      typeof request.query?.api_key === "string"
        ? (request.query.api_key as string)
        : "";
    const supplied = provided || queryKey;

    if (!supplied) {
      throw new UnauthorizedException({
        error:
          "Missing API key. Send Authorization: Bearer <key> or ?api_key=<key>.",
      });
    }
    if (!safeCompare(supplied, required)) {
      this.logger.warn(
        `Rejected request with invalid API key from ${request.ip}`,
      );
      throw new UnauthorizedException({ error: "Invalid API key" });
    }
    return true;
  }
}

function safeCompare(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}
