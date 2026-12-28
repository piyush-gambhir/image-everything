import type { Destination } from "@/components/tool-search"
import { asset } from "@/lib/asset"
import { TOOL_MANIFEST } from "@/lib/tools/manifest"

const page = (path: string) =>
  asset(process.env.NEXT_PUBLIC_BASE_PATH ? `${path}/` : path)

/** What the search in the header can find. */
export const destinations: Destination[] = [
  {
    title: "Photo studio",
    href: page("/studio"),
    keywords: "local edit photo offline browser",
  },
  ...[...TOOL_MANIFEST]
    .sort((a, b) => Number(b.id === "resize") - Number(a.id === "resize"))
    .map((tool) => ({
      title: tool.title,
      href: page(`/${tool.slug}`),
      keywords: tool.description,
    })),
  {
    title: "Quickstart",
    href: page("/docs/quickstart"),
    keywords: "docs install run docker",
  },
  {
    title: "API reference",
    href: page("/docs/api-reference"),
    keywords: "docs rest endpoint",
  },
  {
    title: "Self-hosting",
    href: page("/docs/self-hosting"),
    keywords: "docs server docker deploy",
  },
]
