import {
  ArrowRight,
  Crop,
  Minimize2,
  RefreshCw,
  Scaling,
  SlidersHorizontal,
} from "lucide-react"
import type { Viewport } from "next"
import Link from "next/link"
import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc"

import { CodeTabs } from "@/components/code-tabs"
import { DotField } from "@/components/dot-field"
import { EffectGrid } from "@/components/effect-grid"
import { LiveEditor } from "@/components/live-editor"
import { MarketingHeader } from "@/components/marketing-header"
import { PipelineStrip } from "@/components/pipeline-strip"
import { SiteProvider } from "@/components/provider"
import { Section } from "@/components/section"
import { SiteFooter } from "@/components/site-footer"
import { destinations } from "@/lib/destinations"
import { fieldColor } from "@/lib/theme-color"
import { CATEGORY_META, TOOL_MANIFEST } from "@/lib/tools/manifest"
import { TOOL_ICON_REGISTRY } from "@/lib/tools/registry"
import { TOOL_CATEGORIES } from "@/lib/tools/types"

/** The page opens on the hero, so the browser's bar starts in its colour. */
export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: fieldColor,
}

const SHORTCUTS = [
  { href: "/resize", label: "Resize", icon: Scaling },
  { href: "/crop", label: "Crop", icon: Crop },
  { href: "/compress", label: "Compress", icon: Minimize2 },
  { href: "/convert", label: "Convert", icon: RefreshCw },
  { href: "/filters", label: "Filters", icon: SlidersHorizontal },
]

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
    <SiteProvider>
      <MarketingHeader overField destinations={destinations} />
      <main className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-20 pb-20 sm:gap-28 sm:pb-28">
        <section className="hero">
          <div className="wrap flex flex-col items-center pt-5 text-center sm:pt-8">
            <h1 className="display">Open-source tools for every image</h1>
            <p className="mt-4 mb-6 max-w-[46rem] text-[1.0625rem] leading-normal text-balance sm:mt-5 sm:mb-7 sm:text-xl">
              Edit a photo right in your browser. Or host {TOOL_MANIFEST.length}{" "}
              tools and a REST API yourself, and automate whole batches.
            </p>
            <div className="bg-page text-ink grid w-full max-w-[46rem] gap-2 rounded-2xl p-2 text-left">
              <ul
                aria-label="Go straight to a tool"
                className="flex flex-wrap gap-1"
              >
                {SHORTCUTS.map(({ href, label, icon: Icon }) => (
                  <li key={href} className="sm:flex-1">
                    <Link
                      href={href}
                      className="hover:text-on-accent flex h-11 items-center justify-center gap-2 rounded-lg px-3 text-[0.9375rem] font-medium hover:bg-accent"
                    >
                      <Icon aria-hidden="true" className="size-4" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="bg-raised flex flex-col gap-x-8 gap-y-3 rounded-xl p-4 sm:flex-row sm:items-center">
                <p className="text-soft flex-1 leading-normal">
                  Resize, recolor and save a photo in the studio. It never
                  leaves your browser.
                </p>
                <Link href="/studio" className="main-button">
                  Open photo studio{" "}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </div>
          </div>
          <DotField />
        </section>

        <section id="demo" className="wrap">
          <h2 className="title">Drag the edit across the photo</h2>
          <p className="text-soft mt-3 mb-8 text-lg">
            Drag sideways to compare it with the original, and up or down to
            change its strength.
          </p>
          <LiveEditor />
        </section>

        <section id="tools" className="wrap">
          <h2 className="title">One photo, {TOOL_MANIFEST.length} tools</h2>
          <p className="text-soft mt-3 mb-8 max-w-[46rem] text-lg text-pretty">
            Convert and Extract channel work right here, like the studio. The
            rest run on{" "}
            <Link href="/docs/quickstart" className="text-link">
              your own server
            </Link>
            .
          </p>
          <EffectGrid slugs={SLUGS} />
          <div className="mt-10 grid gap-6">
            {TOOL_CATEGORIES.map((category) => (
              <div
                key={category}
                className="grid gap-x-6 gap-y-3 lg:grid-cols-[12rem_minmax(0,1fr)]"
              >
                <h3 className="text-xl leading-tight font-semibold tracking-[-0.015em] lg:pt-2.5">
                  {CATEGORY_META[category].label}
                </h3>
                <ul className="flex flex-wrap gap-2">
                  {TOOL_MANIFEST.filter(
                    (tool) => tool.category === category
                  ).map((tool) => {
                    const Icon = TOOL_ICON_REGISTRY[tool.id]
                    return (
                      <li key={tool.id}>
                        <Link
                          href={`/${tool.slug}`}
                          prefetch={false}
                          title={tool.description}
                          className="group bg-raised hover:text-on-accent focus-visible:text-on-accent flex min-h-11 items-center gap-2.5 rounded-lg px-3.5 text-[0.9375rem] font-medium transition-colors hover:bg-accent focus-visible:bg-accent motion-reduce:transition-none"
                        >
                          <Icon
                            aria-hidden="true"
                            className="text-accent-ink group-hover:text-on-accent group-focus-visible:text-on-accent size-4 shrink-0"
                          />
                          {tool.shortTitle}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="pipelines" className="wrap">
          <h2 className="title">Chain edits into a single request</h2>
          <p className="text-soft mt-3 mb-8 max-w-[46rem] text-lg text-pretty">
            A pipeline decodes your image once, runs up to 20 steps in order,
            and encodes once at the end. Build it visually, export the JSON,
            then reuse it on a batch of up to 20 images.
          </p>
          <PipelineStrip />
          <div className="mt-8">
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
          <p className="mt-3 flex flex-wrap gap-x-7">
            <Link
              href="/pipeline"
              className="text-link inline-flex min-h-11 items-center"
            >
              Build a pipeline
            </Link>
            <Link
              href="/docs/pipelines"
              className="text-link inline-flex min-h-11 items-center"
            >
              Pipeline guide
            </Link>
          </p>
        </section>

        <Section
          id="self-host"
          title="Run it on your own server"
          intro={
            <>
              <p>
                Two published containers, one Compose file. Images are held in
                memory for the length of a request and never written to disk.
              </p>
              <Link
                href="/docs/self-hosting"
                className="text-link mt-2 inline-flex min-h-11 items-center"
              >
                Self-hosting guide
              </Link>
            </>
          }
        >
          <div className="plain-code bg-raised overflow-hidden rounded-xl">
            <ServerCodeBlock lang="bash" code={COMPOSE} />
          </div>
          <dl className="mt-2 grid gap-2">
            {LIMITS.map(([term, detail]) => (
              <div
                key={term}
                className="bg-raised grid gap-x-4 rounded-xl px-5 py-3.5 leading-relaxed sm:grid-cols-[6rem_1fr]"
              >
                <dt className="font-semibold">{term}</dt>
                <dd className="text-soft">{detail}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </main>
      <SiteFooter />
    </SiteProvider>
  )
}
