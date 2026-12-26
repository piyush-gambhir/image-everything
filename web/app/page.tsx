import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc"
import Link from "next/link"

import { CardFan } from "@/components/card-fan"
import { CodeTabs } from "@/components/code-tabs"
import { EffectGrid } from "@/components/effect-grid"
import { LiveEditor } from "@/components/live-editor"
import { MarketingHeader } from "@/components/marketing-header"
import { PRINTS } from "@/components/photo-prints"
import { PipelineStrip } from "@/components/pipeline-strip"
import { SiteFooter } from "@/components/site-footer"
import { CATEGORY_META, TOOL_MANIFEST } from "@/lib/tools/manifest"
import { TOOL_CATEGORIES } from "@/lib/tools/types"

const CURL = `curl --fail-with-body "$API_URL/api/v2/images/process" \\
  -F "file=@photo.jpg" \\
  -F 'options={
    "steps": [
      { "op": "resize", "options": { "width": 1200 } },
      { "op": "adjust", "options": { "saturation": 1.4 } },
      { "op": "frame", "options": { "radius": 32 } }
    ],
    "output": { "format": "webp", "quality": 80 }
  }' \\
  -o photo.webp`

const JAVASCRIPT = `const body = new FormData()
body.append("file", photo)
body.append("options", JSON.stringify({
  steps: [
    { op: "resize", options: { width: 1200 } },
    { op: "adjust", options: { saturation: 1.4 } },
    { op: "frame", options: { radius: 32 } },
  ],
  output: { format: "webp", quality: 80 },
}))

const response = await fetch(\`\${API_URL}/api/v2/images/process\`, {
  method: "POST",
  body,
})
const webp = await response.blob()`

const COMPOSE = `curl -fsSLO https://raw.githubusercontent.com/piyush-gambhir/image-everything/main/docker-compose.published.yml
export IMAGE_WORKER_TOKEN="$(openssl rand -hex 32)"
export API_KEY="$(openssl rand -hex 32)"
docker compose -f docker-compose.published.yml up -d --wait`

const LIMITS = [
  ["Reads", "JPEG, PNG, WebP, AVIF, GIF, TIFF and HEIC stills"],
  ["Writes", "JPEG, PNG, WebP, AVIF, GIF and TIFF"],
  ["Size", "25 MiB a file, 20 files in a batch"],
  ["Access", "Optional API key and a rate limit for each client"],
]

const SLUGS: ReadonlySet<string> = new Set(
  TOOL_MANIFEST.map((tool) => tool.slug)
)

export default function HomePage() {
  return (
    <div className="flex min-h-svh flex-col">
      <MarketingHeader />
      <main className="flex-1">
        <section className="sky">
          <div className="site-container hero-copy pt-12 sm:pt-16">
            <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
              <h1 className="display-1">Edit images by hand or by API</h1>
              <p className="lead mt-5 max-w-lg">
                {TOOL_MANIFEST.length} tools to compress, convert, crop, color
                and inspect images. Everything in the browser works the same
                from your code.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/tools" className="btn btn-primary">
                  Open the tools
                </Link>
                <Link href="/docs/quickstart" className="btn btn-secondary">
                  Read the quickstart
                </Link>
              </div>
            </div>
          </div>
          <div className="mt-12 px-4 sm:mt-8">
            <CardFan cards={PRINTS} />
          </div>
        </section>

        <section>
          <div className="site-container pt-[clamp(5rem,10vw,8.5rem)]">
            <h2 className="display-2">Drag the edit across the photo</h2>
            <div className="mt-10">
              <LiveEditor />
            </div>
          </div>
        </section>

        <section id="tools">
          <div className="site-container pt-[clamp(5rem,10vw,8.5rem)] pb-12 sm:pb-16">
            <h2 className="display-2">
              One photo, {TOOL_MANIFEST.length} tools
            </h2>
          </div>
          <EffectGrid slugs={SLUGS} />
          <div className="site-container site-section">
            <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {TOOL_CATEGORIES.map((category) => (
                <div key={category}>
                  <h3 className="display-3">{CATEGORY_META[category].label}</h3>
                  <ul className="mt-3 columns-2 gap-6">
                    {TOOL_MANIFEST.filter(
                      (tool) => tool.category === category
                    ).map((tool) => (
                      <li key={tool.id} className="break-inside-avoid">
                        <Link
                          href={`/${tool.slug}`}
                          className="focus-ring block rounded-sm py-1 text-[0.9375rem] text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {tool.shortTitle}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pipelines" className="band">
          <div className="site-container site-section">
            <div className="max-w-3xl">
              <h2 className="display-2">Chain edits into a single request</h2>
              <p className="lead mt-4">
                A pipeline decodes your image once, runs up to 20 steps in
                order, and encodes once at the end. Build it visually, export
                the JSON, then reuse it on a batch of up to 20 images.
              </p>
            </div>
            <div className="mt-12">
              <PipelineStrip />
            </div>
            <div className="mt-10">
              <CodeTabs
                tabs={[
                  {
                    label: "cURL",
                    content: <ServerCodeBlock lang="bash" code={CURL} />,
                  },
                  {
                    label: "JavaScript",
                    content: <ServerCodeBlock lang="ts" code={JAVASCRIPT} />,
                  },
                ]}
              />
            </div>
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
              <Link href="/pipeline" className="text-link">
                Build a pipeline
              </Link>
              <Link href="/docs/pipelines" className="text-link">
                Pipeline guide
              </Link>
            </div>
          </div>
        </section>

        <section id="self-host">
          <div className="site-container site-section grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-20">
            <div>
              <h2 className="display-2">Run it on your own server</h2>
              <p className="lead mt-4">
                Two published containers, one Compose file. Images are held in
                memory for the length of a request and never written to disk.
              </p>
              <Link
                href="/docs/self-hosting"
                className="text-link mt-6 inline-block"
              >
                Self-hosting guide
              </Link>
            </div>
            <div className="min-w-0">
              <div className="landing-code overflow-hidden rounded-xl bg-surface-2">
                <ServerCodeBlock lang="bash" code={COMPOSE} />
              </div>
              <dl className="mt-6">
                {LIMITS.map(([term, detail]) => (
                  <div
                    key={term}
                    className="grid grid-cols-[6rem_1fr] gap-4 py-2.5 text-[0.9375rem]"
                  >
                    <dt className="font-medium">{term}</dt>
                    <dd className="text-muted-foreground">{detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
