# syntax=docker/dockerfile:1

# Default target: the standard container image. `--target lambda` builds the
# AWS Lambda image (same app plus the Lambda Web Adapter extension).
ARG LAMBDA_ADAPTER_IMAGE=public.ecr.aws/awsguru/aws-lambda-adapter:1.1.0@sha256:17cfd08eff1dfea3f6a9a1e9c65fdac80aa4919b6085e746615530f43f57d2f1

FROM ${LAMBDA_ADAPTER_IMAGE} AS lambda-adapter


FROM --platform=$BUILDPLATFORM node:26.15.1-bookworm-slim AS prepare
RUN npm install --global --allow-scripts=pnpm pnpm@12.30.1
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME/bin:$PNPM_HOME:$PATH
ENV TURBO_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json ./
RUN pnpm add -g turbo@^2
COPY . .
RUN turbo prune @image-everything/image-worker --docker

FROM node:26.15.1-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME/bin:$PNPM_HOME:$PATH
WORKDIR /app
RUN npm install --global --allow-scripts=pnpm pnpm@12.30.1

FROM base AS dependencies
COPY --from=prepare /app/out/json/ ./
COPY .npmrc ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

FROM dependencies AS build
COPY --from=prepare /app/out/full/ ./

ARG TURBO_TEAMID=
RUN --mount=type=secret,id=turbo_token \
    TURBO_TOKEN="$(cat /run/secrets/turbo_token 2>/dev/null || true)" \
    pnpm exec turbo run build --filter=@image-everything/image-worker...

RUN pnpm --filter @image-everything/image-worker deploy --prod /image-worker

FROM node:26.15.1-bookworm-slim AS app
ENV NODE_ENV=production
ENV PORT=3020
WORKDIR /app

COPY --from=build --chown=node:node /image-worker/ ./
COPY --chown=node:node LICENSE /app/LICENSE
CMD ["node", "dist/server.js"]

# Lambda's filesystem is read-only except /tmp, where fontconfig keeps its cache.
# /ready needs the worker token, so the adapter waits on the public /health.
# Replies stream, so they are not held to Lambda's 6 MB buffered-response limit;
# the function URL must use the RESPONSE_STREAM invoke mode
# (workers/deploy-lambda.sh sets it).
FROM app AS lambda
COPY --from=lambda-adapter /lambda-adapter /opt/extensions/lambda-adapter
ENV AWS_LWA_PORT=3020 \
    AWS_LWA_READINESS_CHECK_PATH=/health \
    AWS_LWA_INVOKE_MODE=response_stream \
    HOME=/tmp \
    XDG_CACHE_HOME=/tmp

FROM app AS runtime
USER node
EXPOSE 3020
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.IMAGE_WORKER_PORT||process.env.PORT||'3020')+'/ready',{headers:{authorization:'Bearer '+process.env.IMAGE_WORKER_TOKEN}}).then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]

