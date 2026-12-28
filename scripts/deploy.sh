#!/usr/bin/env bash



set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

DEPLOY_TARGET="${1:-production}"
DEPLOY_ENV_FILE=".env.deploy.${DEPLOY_TARGET}"

if [[ ! -f "$DEPLOY_ENV_FILE" ]]; then
  echo "error: ${DEPLOY_ENV_FILE} not found" >&2
  echo "copy .env.deploy.example to ${DEPLOY_ENV_FILE} and fill it in" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$DEPLOY_ENV_FILE"
set +a

: "${DOCKERHUB_USERNAME:?set DOCKERHUB_USERNAME in ${DEPLOY_ENV_FILE}}"
: "${DOCKERHUB_TOKEN:?set DOCKERHUB_TOKEN in ${DEPLOY_ENV_FILE}}"
: "${NEXT_PUBLIC_API_URL:?set NEXT_PUBLIC_API_URL in ${DEPLOY_ENV_FILE}}"

API_IMAGE_NAME="${API_IMAGE_NAME:-${DOCKERHUB_USERNAME}/image-everything-api}"
WORKER_IMAGE_NAME="${WORKER_IMAGE_NAME:-${DOCKERHUB_USERNAME}/image-everything-worker}"
WEB_IMAGE_NAME="${WEB_IMAGE_NAME:-${DOCKERHUB_USERNAME}/image-everything-web}"
BUILD_PLATFORMS="${BUILD_PLATFORMS:-linux/amd64,linux/arm64}"
RELEASE_SHA="$(git rev-parse --short HEAD)"
RELEASE_DATE="$(date -u +%Y%m%d)"
IMMUTABLE_TAG="${DEPLOY_TARGET}-${RELEASE_DATE}-${RELEASE_SHA}"
CHANNEL_TAG="${DEPLOY_TARGET}"
if [[ "$DEPLOY_TARGET" == "production" ]]; then
  CHANNEL_TAG="latest"
fi

echo "$DOCKERHUB_TOKEN" | docker login \
  --username "$DOCKERHUB_USERNAME" \
  --password-stdin

BUILD_SECRET_ARGS=()
if [[ -n "${TURBO_TOKEN:-}" ]]; then
  BUILD_SECRET_ARGS+=(--secret "id=turbo_token,env=TURBO_TOKEN")
fi

build_image() {
  local image="$1" dockerfile="$2"
  shift 2
  echo "Building ${image}:${IMMUTABLE_TAG}"
  docker buildx build \
    --platform "$BUILD_PLATFORMS" \
    --file "$dockerfile" \
    "$@" \
    ${BUILD_SECRET_ARGS[@]+"${BUILD_SECRET_ARGS[@]}"} \
    --tag "${image}:${IMMUTABLE_TAG}" \
    --tag "${image}:${CHANNEL_TAG}" \
    --provenance=true \
    --push \
    .
}

build_image "$WORKER_IMAGE_NAME" workers/image-worker/Dockerfile
build_image "$API_IMAGE_NAME" backend/Dockerfile
build_image "$WEB_IMAGE_NAME" web/Dockerfile \
  --build-arg "NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}" \
  --build-arg "NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL:-}" \
  --build-arg "NEXT_PUBLIC_API_KEY=${NEXT_PUBLIC_API_KEY:-}"

echo "Published:"
echo "  ${WORKER_IMAGE_NAME}:${IMMUTABLE_TAG}"
echo "  ${WORKER_IMAGE_NAME}:${CHANNEL_TAG}"
echo "  ${API_IMAGE_NAME}:${IMMUTABLE_TAG}"
echo "  ${API_IMAGE_NAME}:${CHANNEL_TAG}"
echo "  ${WEB_IMAGE_NAME}:${IMMUTABLE_TAG}"
echo "  ${WEB_IMAGE_NAME}:${CHANNEL_TAG}"
