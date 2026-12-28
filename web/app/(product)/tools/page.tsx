import type { Metadata } from "next"

import { ToolExplorer } from "@/components/tool-explorer"
import { TOOL_MANIFEST } from "@/lib/tools/manifest"

export const metadata: Metadata = {
  title: "Tools",
  description: `Search all ${TOOL_MANIFEST.length} image tools and run them on your image server.`,
}

export default function ToolsPage() {
  return <ToolExplorer />
}
