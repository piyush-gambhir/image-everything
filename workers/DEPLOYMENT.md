# Deploying the image API and worker

The API and image runtime are independently deployable Node.js containers. The
API forwards requests to the worker over a private network. The console calls the
public API origin; no worker URL or worker token belongs in a browser bundle.

## Pull and run the public images

No source checkout or Node.js installation is required. Install Docker with
Compose v2, then download the standalone configuration:

```sh
curl -fsSLO https://raw.githubusercontent.com/piyush-gambhir/image-everything/main/docker-compose.published.yml
export IMAGE_WORKER_TOKEN="$(openssl rand -hex 32)"
export API_KEY="$(openssl rand -hex 32)"
docker compose -f docker-compose.published.yml pull
docker compose -f docker-compose.published.yml up -d --wait
curl --fail http://localhost:3001/api/ready
```

Both images support `linux/amd64` and `linux/arm64`; Docker selects the matching
platform. They contain the repository's MIT license at `/app/LICENSE` and
run as non-root users. Public GHCR images need no registry login.

The API is available at `http://localhost:3001`, with Swagger at `/api/docs`.
Try a conversion:

```sh
curl --fail-with-body -H "Authorization: Bearer $API_KEY" \
  -F file=@photo.png -F 'options={"format":"webp","quality":80}' \
  http://localhost:3001/api/v2/images/convert -o photo.webp
```

Save your tokens in the deployment environment or secret manager. The published
Compose file requires both tokens and binds the API to loopback by default.
Set `API_BIND_ADDRESS=0.0.0.0` to expose it on the host's interfaces, `API_PORT`
to change the host port, and `CORS_ORIGIN` for your browser application's origin.
The worker has no published host port. Serve remote deployments through your
HTTPS ingress. Health, readiness, and capabilities remain public; processing
requests require the API bearer token.

`latest` follows verified builds of `main`. Pin both images using the same
`IMAGE_TAG=sha-<full-commit>` or a published `workers-v*` release's version.
To update, run `pull` and `up -d --wait` again. To roll back, set `IMAGE_TAG` to
the previous published commit tag and repeat those commands. To stop:

```sh
docker compose -f docker-compose.published.yml down
```

These images provide the processing API, Swagger UI, and private worker. The
Next.js tool console is available in the source-build stack below because its
public API URL is configured at build time.

## Docker Compose from source

From the repository root:

```sh
export IMAGE_WORKER_TOKEN=replace-with-a-long-random-private-token
docker compose up --build
curl --fail http://localhost:3001/api/ready
curl --fail http://localhost:3001/api/v2/capabilities
```

Compose publishes the API and console ports and leaves the worker private.
Set `API_KEY` when public API access requires authentication, and set
`CORS_ORIGIN` to the console's origin. A `NEXT_PUBLIC_API_KEY` is visible to
browser users and must not contain a private credential.

## Build separate runtime images

Both commands use the repository root as their context so the shared contracts
can be built with each service:

```sh
docker build -f workers/image-worker/Dockerfile -t image-everything-worker:local .
docker build -f backend/Dockerfile -t image-everything-api:local .
```

Connect both containers to a private network. Configure the API with
`IMAGE_WORKER_URL=http://worker:3020` and the same `IMAGE_WORKER_TOKEN` as the
worker. Keep worker ingress private and use your platform's secret manager.
Ordinary container hosts, Kubernetes, ECS, and Cloud Run can run the standard
images with suitable networking and resource limits. To run the worker on AWS
Lambda, see [Deploy the worker to AWS Lambda](#deploy-the-worker-to-aws-lambda).

## Worker configuration

| Variable                               | Default     | Purpose                                                              |
| -------------------------------------- | ----------- | -------------------------------------------------------------------- |
| `IMAGE_WORKER_TOKEN`                   | required    | Private bearer token shared with the gateway                         |
| `IMAGE_WORKER_PORT`                    | `3020`      | Listen port; falls back to `PORT` when unset                         |
| `HOST`                                 | `0.0.0.0`   | Listen interface                                                     |
| `IMAGE_WORKER_MAX_REQUEST_BYTES`       | `104857600` | Aggregate uploaded image bytes; may lower the shared 100 MiB ceiling |
| `IMAGE_WORKER_MAX_CONCURRENT_REQUESTS` | `2`         | Concurrent admitted execution requests; integer from 1 to 32         |

The multipart parser permits a bounded framing allowance in addition to the
image-byte ceiling. Shared per-file, decoded-pixel, output-size, and pipeline
limits continue to apply. The API's `IMAGE_WORKER_DEADLINE_MS` controls how long
the gateway waits; it does not increase the worker's execution deadline.

Set container memory and CPU limits in the deployment platform. Admission limits
reduce simultaneous work but are not a substitute for process memory limits.
A timed-out operation retains its slot while native execution continues.
Choose a concurrency setting based on representative images and codec memory
use, and align gateway timeouts and platform request concurrency accordingly.

## Deploy the worker to AWS Lambda

`docker build --target lambda -f workers/image-worker/Dockerfile .` builds the
worker with the [AWS Lambda Web Adapter](https://github.com/awslabs/aws-lambda-web-adapter),
which turns each function URL request into an ordinary HTTP request to the
worker's own server. The default target is still the standard image. The
gateway in `backend/` does not sign its requests, so it cannot call an
IAM-protected function URL; a Lambda worker is for services that call the
worker directly.

### Limits on Lambda

- **Request body: about 4.4 MB of image data.** A function URL accepts 6 MB per
  request and binary bodies travel base64-encoded. Lambda refuses a larger
  request with `413` before the worker sees it, so Lambda's limit applies
  before the worker's own 25 MiB per file.
- **Replies: up to 200 MB.** The Lambda image streams its replies
  (`AWS_LWA_INVOKE_MODE=response_stream`), and the function URL must use the
  `RESPONSE_STREAM` invoke mode, which the deploy script sets. After the first
  6 MB a reply streams at up to 2 MB/s. A buffered URL stops at 6 MB with a bare
  `502`.
- **One request per environment.** Lambda sends each execution environment one
  request at a time and starts another environment for each concurrent call.
  A new environment takes a moment before its first reply. An operation that
  hit the worker's deadline keeps its admission slot while it finishes, so an
  environment where that happened twice answers `503` until one completes.
- **Public endpoint.** Function URLs have no PrivateLink endpoint: callers in a
  VPC reach them through a NAT gateway or other internet egress. IAM
  authentication decides who may call, and the worker token still applies.

### Deploy

```sh
cp workers/image-worker/.env.deploy.example workers/image-worker/.env.deploy.lambda
```

Set at least:

```dotenv
AWS_REGION=ap-south-1
ECR_REPOSITORY=image-everything-image-worker
FUNCTION_NAME=image-everything-image-worker
LAMBDA_EXECUTION_ROLE_ARN=arn:aws:iam::<account-id>:role/<lambda-exec-role>
IMAGE_WORKER_TOKEN=<a long random value>
```

Then deploy, in the Region where the calling services run:

```sh
bash workers/deploy-lambda.sh image-worker
```

The script deploys by digest. It builds the Lambda image for the function's
architecture (`ARCHITECTURE`, default `arm64`) and pushes it to ECR (or takes
`IMAGE_DIGEST`, an image already in ECR), checks that ECR holds that digest as
a single-platform image, and points the function at
`<repository>@sha256:...`. It then publishes a version, checks that the version
runs that digest, moves the alias (`ALIAS_NAME`, default `live`) to it and
prints the previous version for a rollback. The alias gets the function URL that
callers use: `AWS_IAM` authentication (or `FUNCTION_URL_AUTH=NONE`) and the
`RESPONSE_STREAM` invoke mode. Last, it sets the function's log group to keep
logs for `LOG_RETENTION_DAYS` (default 30) instead of forever.

A function that already exists keeps its configuration: its environment
variables survive (the script adds `AWS_LWA_INVOKE_MODE` and, when set,
`IMAGE_WORKER_TOKEN`), memory and timeout change only when `MEMORY_MB` or
`TIMEOUT_S` is set, and every update names the revision it read, so a change
made in the meantime fails the deploy instead of being overwritten. A new
function gets 2048 MiB and a 90-second timeout, which leaves time to stream a
large reply after an operation that ran close to its 30-second deadline. The
script refuses an `ARCHITECTURE` that differs from an existing function's, and
a redeploy without `IMAGE_WORKER_TOKEN` when the function has none. The token is stored in the
function's environment, where anyone allowed to read the function's
configuration can see it.

`INVOKE_MODE=BUFFERED` sets the function URL and the adapter back to buffered
replies, for callers that use Lambda's `Invoke` API instead of the function
URL. Replies then stop at about 6 MB.

### Call the worker

Give each calling service's IAM role both actions; since late 2025 a function
URL needs `lambda:InvokeFunction` as well as `lambda:InvokeFunctionUrl`:

```json
{
  "Effect": "Allow",
  "Action": ["lambda:InvokeFunctionUrl", "lambda:InvokeFunction"],
  "Resource": [
    "arn:aws:lambda:<region>:<account-id>:function:<function-name>",
    "arn:aws:lambda:<region>:<account-id>:function:<function-name>:*"
  ]
}
```

Sign each request with SigV4 for service `lambda`. The signature takes the
`Authorization` header, so send the worker token in `x-image-worker-key`. From
Node.js, for example with [`aws4fetch`](https://github.com/mhart/aws4fetch) and
the AWS SDK's credential chain:

```ts
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { AwsClient } from "aws4fetch";

const credentials = fromNodeProviderChain();

async function toWebp(photo: Blob): Promise<Buffer> {
  // retries: 0, because aws4fetch otherwise repeats every 5xx and 429 up to 10 times.
  const aws = new AwsClient({
    ...(await credentials()),
    service: "lambda",
    region: "ap-south-1",
    retries: 0,
  });
  const form = new FormData();
  form.append("file", photo, "photo.png");
  form.append("options", JSON.stringify({ format: "webp", quality: 80 }));
  // aws4fetch signs a Request's body as bytes; it refuses a bare FormData.
  const request = new Request(`${IMAGE_WORKER_URL}v2/convert`, {
    method: "POST",
    headers: { "x-image-worker-key": IMAGE_WORKER_TOKEN },
    body: form,
  });
  const res = await aws.fetch(request);
  if (!res.ok)
    throw new Error(`image-worker ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}
```

`curl --aws-sigv4` signs `-d` and `--data-binary` bodies but not `-F` forms,
so use a signing library for processing routes. It works for a quick check of
`/health`, which the deploy script prints.

Errors that come from Lambda rather than the worker: `403` (the caller's role
lacks one of the two actions, or the signature is wrong), `413` (request over
6 MB), `429` (the account or function is out of concurrency; retry with
backoff) and `502` (the function crashed or timed out before replying). If the
function times out while a reply is streaming, the caller gets a `200` whose
body stops early, so raise `TIMEOUT_S` rather than cut it close.

### Operating notes

- Send traffic to the alias URL, not the unqualified function: `$LATEST`
  changes during a deploy, a version never does, and moving the alias back to
  the printed previous version is the rollback.
- A function nobody calls for a long time goes `Inactive`. Calls then fail
  until Lambda has restored it, which can take a minute or more, so callers
  should retry with backoff rather than once.
  Deleting the image a version uses from ECR also makes it `Inactive`, so keep
  ECR lifecycle rules away from images that a version still runs.
- To cap how many copies the worker may run at once (and protect the account's
  other functions), reserve concurrency:
  `aws lambda put-function-concurrency --function-name <name> --reserved-concurrent-executions 20`.
- The Lambda Web Adapter image comes from ECR Public, which rate-limits
  GitHub's shared runners, so CI builds the Lambda target only when the
  repository variable `BUILD_LAMBDA_IMAGE` is `true`.

## Verification and releases

`.github/workflows/workers-ci.yml` verifies shared contracts, the gateway and
worker, builds both standard containers, and checks authenticated image
conversion and a lossless pixel decode/encode round-trip through the gateway. It also runs independently for relevant
pull requests and can be reused by publishing.

`.github/workflows/publish-worker-images.yml` publishes the gateway and worker
only after that verification succeeds. The configured image names are:

- `ghcr.io/piyush-gambhir/image-everything-api`
- `ghcr.io/piyush-gambhir/image-everything-image-worker`

Publishing produces immutable `sha-<commit>` tags, `latest` for `main`, `edge`
for other manually dispatched branches, and a version for `workers-v*` tags.
Images target `linux/amd64` and `linux/arm64` and include OCI metadata and
build attestations. Pin a commit tag or digest when deploying. Publishing an
image does not deploy or restart an application.

### First publication and public access

Publishing links each package to this public repository. GHCR package visibility
is separate from repository visibility: after first publication, the maintainer
must open each package's **Package settings → Change visibility → Public**.
Subsequent pushes retain that visibility. See
[GitHub's package visibility instructions](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility).

Verify both image names can be pulled without registry credentials before
announcing a release. The packages are:

- [Image Everything API](https://github.com/users/piyush-gambhir/packages/container/package/image-everything-api)
- [Image Everything worker](https://github.com/users/piyush-gambhir/packages/container/package/image-everything-image-worker)
