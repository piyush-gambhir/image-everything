import type { MetadataRoute } from "next"

import { env } from "@/env"
import { source } from "@/lib/source"
import { TOOL_MANIFEST } from "@/lib/tools/manifest"

export const dynamic = "force-static"

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/tools",
    "/studio",
    ...TOOL_MANIFEST.map(({ slug }) => `/${slug}`),
    ...source.getPages().map(({ url }) => url),
  ]
  return paths.map((path) => ({
    url: `${env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}${path === "/" ? "" : path}/`,
  }))
}
