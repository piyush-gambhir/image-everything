import defaultMdxComponents from "fumadocs-ui/mdx"
import type { MDXComponents } from "mdx/types"

import { EndpointList, ToolTable } from "@/components/docs/reference"

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return { ...defaultMdxComponents, EndpointList, ToolTable, ...components }
}
