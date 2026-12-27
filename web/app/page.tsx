import { BrandIcon } from "@/components/brand-icon"
import {
  Images,
  Server,
  Scaling,
  Crop,
  Minimize2,
  RefreshCw,
  SlidersHorizontal,
  ArrowRight,
  ArrowUpRight,
  Plus,
} from "lucide-react"
import { HomeSearch, HomeNav, HomeMotion } from "./home-search"
import styles from "./home.module.css"
import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc"
import Link from "next/link"

import { CodeTabs } from "@/components/code-tabs"
import { EffectGrid } from "@/components/effect-grid"
import { LiveEditor } from "@/components/live-editor"
import { PipelineStrip } from "@/components/pipeline-strip"
import { SiteFooter } from "@/components/site-footer"
import { site } from "@/lib/site"
import { CATEGORY_META, TOOL_MANIFEST } from "@/lib/tools/manifest"
import { TOOL_ICON_REGISTRY } from "@/lib/tools/registry"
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
      <main className="flex-1">
        <div data-homepage className={styles.landing}>
          <header className={styles.hero} id="home">
            <HomeMotion />
            <HomeNav>
              <Link className={styles.brand} href="#home">
                <Images />
                Image Everything
              </Link>
              <Link href="/tools">Tools</Link>
              <Link href="#pipelines">Pipelines</Link>

              <Link href="/docs">Docs</Link>
              <Link href="/docs/self-hosting">Self-host</Link>
              <HomeSearch
                items={[
                  {
                    title: "Photo studio",
                    href: "/studio",
                    keywords: "local edit photo offline browser",
                  },
                  ...[...TOOL_MANIFEST]
                    .sort(
                      (a, b) =>
                        Number(b.id === "resize") - Number(a.id === "resize")
                    )
                    .map((tool) => ({
                      title: tool.title,
                      href: "/" + tool.slug,
                      keywords: tool.description,
                    })),
                ]}
              />
              <a href={site.repository} className={styles.demoLink}>
                <BrandIcon name="github" /> GitHub
              </a>
            </HomeNav>
            <div className={styles.mobileLinks}>
              <Link href="/docs/self-hosting">
                <Server /> Self-host
              </Link>
              <a href={site.repository}>
                <BrandIcon name="github" /> GitHub
              </a>
            </div>
            <div className={styles.pitch}>
              <div>
                <h1>Open-source tools for every image</h1>
                <p>
                  Resize, convert and edit photos in your browser. Self-host{" "}
                  {TOOL_MANIFEST.length} tools and a REST API to automate entire
                  batches.
                </p>
              </div>
              <Link className={styles.pill} href="/studio">
                Open photo studio <ArrowRight />
              </Link>
            </div>
            <div className={styles.art}>
              <a className={styles.pin} href="#demo">
                <strong>Before and after</strong>Drag to compare edits
              </a>
            </div>
          </header>
          <div className={styles.grid}>
            <section className={styles.shortcuts} aria-label="Shortcuts">
              <span>Go straight to an image tool</span>
              <Link href="/resize">
                <Scaling />
                Resize
              </Link>
              <Link href="/crop">
                <Crop />
                Crop
              </Link>
              <Link href="/compress">
                <Minimize2 />
                Compress
              </Link>
              <Link href="/convert">
                <RefreshCw />
                Convert
              </Link>
              <Link href="/filters">
                <SlidersHorizontal />
                Filters
              </Link>
            </section>
            <section className={styles.intro}>
              <h2>One photo, ready for every screen</h2>
              <p>
                Get the dimensions, composition and file size right before you
                publish.
              </p>
            </section>
            <div className={styles.cards}>
              <Link data-feature href="/resize">
                <h3>
                  Resize photos
                  <ArrowUpRight />
                </h3>
                <p>Set exact dimensions for a banner or profile photo.</p>
              </Link>
              <Link data-feature href="/crop">
                <h3>
                  Crop an image
                  <ArrowUpRight />
                </h3>
                <p>Select the part of the frame you want to keep.</p>
              </Link>
              <Link data-feature href="/compress">
                <h3>
                  Compress files
                  <ArrowUpRight />
                </h3>
                <p>Reduce file size before publishing to the web.</p>
              </Link>
            </div>
          </div>
        </div>

        <section className={styles.showcase} id="demo">
          <div className={styles.caption}>
            <div>
              <small>Interactive demo</small>
              <h2>Drag the edit across the photo</h2>
            </div>
            <p>
              Choose an effect and move the divider to compare it with the
              original photo.
            </p>
          </div>
          <div className={styles.stage}>
            <LiveEditor />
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
            <div className="tool-directory">
              {TOOL_CATEGORIES.map((category) => (
                <div key={category}>
                  <h3>{CATEGORY_META[category].label}</h3>
                  <ul>
                    {TOOL_MANIFEST.filter(
                      (tool) => tool.category === category
                    ).map((tool) => {
                      const Icon = TOOL_ICON_REGISTRY[tool.id]
                      return (
                        <li key={tool.id}>
                          <Link href={"/" + tool.slug} prefetch={false}>
                            <Icon aria-hidden="true" />
                            <span>{tool.shortTitle}</span>
                            <ArrowUpRight aria-hidden="true" />
                          </Link>
                        </li>
                      )
                    })}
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
        <section id="faq" className={styles.faq}>
          <div>
            <small>FAQ</small>
            <h2>Common questions</h2>
          </div>
          <div>
            <details>
              <summary>
                Which files can I edit?
                <Plus />
              </summary>
              <p>
                Photo Studio opens JPEG, PNG and WebP files. The self-hosted
                tools also read AVIF, GIF, TIFF and HEIC stills. Each file can
                be up to 25 MiB.
              </p>
            </details>
            <details>
              <summary>
                Can I repeat the same edits?
                <Plus />
              </summary>
              <p>
                Use Pipeline to arrange operations in order. Use Batch to
                process up to 20 images at a time.
              </p>
            </details>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
