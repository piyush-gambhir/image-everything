import bundleAnalyzer from "@next/bundle-analyzer"
import { createMDX } from "fumadocs-mdx/next"
import type { NextConfig } from "next"

// Extra hostnames allowed to load dev assets, e.g. a Tailscale or tunnel host.
const allowedDevOrigins = process.env.DEV_ORIGINS?.split(",")
  .map((host) => host.trim())
  .filter(Boolean)

// Set for the public site: static files, served from a path on a shared domain.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH
const staticSite: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
}

async function redirects() {
  return [
    {
      source: "/api-reference",
      destination: "/docs/api-reference",
      permanent: true,
    },
    { source: "/api/og", destination: "/og.png", permanent: false },
  ]
}

const nextConfig: NextConfig = {
  allowedDevOrigins,
  ...(basePath ? staticSite : { output: "standalone", redirects }),
  transpilePackages: ["@image-everything/contracts"],
  turbopack: {
    resolveAlias: {
      // The source, not the CommonJS build, so that unused zod code is dropped.
      "@image-everything/contracts": "../packages/image-contracts/src/index.ts",
    },
  },
  experimental: {
    agentUpgrade: "security",
    // The site and the tools have separate root layouts, so neither can hold the 404 page.
    globalNotFound: true,
    optimizePackageImports: ["@/hooks", "@/utils", "lucide-react"],
  },
}

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})

export default createMDX()(withBundleAnalyzer(nextConfig))
