import bundleAnalyzer from "@next/bundle-analyzer"
import { createMDX } from "fumadocs-mdx/next"
import type { NextConfig } from "next"

// Extra hostnames allowed to load dev assets, e.g. a Tailscale or tunnel host.
const allowedDevOrigins = process.env.DEV_ORIGINS?.split(",")
  .map((host) => host.trim())
  .filter(Boolean)

const nextConfig: NextConfig = {
  allowedDevOrigins,
  async redirects() {
    return [
      {
        source: "/api-reference",
        destination: "/docs/api-reference",
        permanent: true,
      },
    ]
  },
  output: "standalone",
  transpilePackages: ["@image-everything/contracts"],
  turbopack: {
    resolveAlias: {
      "@image-everything/contracts":
        "../packages/image-contracts/dist/index.js",
    },
  },
  serverExternalPackages: ["sharp", "heic-decode"],
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: ["@/hooks", "@/utils", "lucide-react"],
  },
}

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})

export default createMDX()(withBundleAnalyzer(nextConfig))
