import { EndpointFilter } from "./endpoint-filter"
import { ChevronDown } from "lucide-react"
import Link from "next/link"

import { API_ENDPOINTS } from "@/lib/tools/api-reference"
import { TOOL_MANIFEST } from "@/lib/tools/manifest"
import type { ToolCategory } from "@/lib/tools/types"

export function ToolTable({ category }: { category: ToolCategory }) {
  return (
    <div className="doc-tools">
      <table>
        <thead>
          <tr>
            <th>Tool</th>
            <th>What it does</th>
            <th>Returns</th>
          </tr>
        </thead>
        <tbody>
          {TOOL_MANIFEST.filter((tool) => tool.category === category).map(
            (tool) => (
              <tr key={tool.id}>
                <td className="whitespace-nowrap">
                  <Link href={`/${tool.slug}`}>{tool.shortTitle}</Link>
                </td>
                <td>{tool.description}</td>
                <td className="whitespace-nowrap">
                  {tool.resultKind === "json"
                    ? "JSON"
                    : tool.resultKind === "zip"
                      ? "ZIP"
                      : "Image"}
                </td>
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  )
}

export function EndpointList() {
  return (
    <EndpointFilter
      rows={API_ENDPOINTS.map((operation) => ({
        key: operation.key,
        terms: [
          operation.key,
          operation.endpoint,
          operation.description,
          operation.resultKind,
        ]
          .join(" ")
          .toLowerCase(),
        content: (
          <details key={operation.key} className="group">
            <summary className="flex cursor-pointer list-none flex-col gap-1 px-4 py-3.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <span className="flex items-start gap-2 font-mono text-[0.8125rem] font-medium break-all">
                <span className="text-brand">POST</span>
                {operation.endpoint}
                <ChevronDown
                  aria-hidden
                  className="ml-auto size-4 shrink-0 transition-transform group-open:rotate-180"
                />
              </span>
              <span className="text-sm text-muted-foreground">
                {operation.description}
              </span>
            </summary>
            <div className="space-y-4 bg-surface-2 px-4 py-4 text-sm">
              <p className="text-muted-foreground">
                Default options · {operation.resultKind.toUpperCase()} output
              </p>
              <pre className="overflow-x-auto rounded-lg bg-surface-1 p-3 font-mono text-[0.8125rem] leading-relaxed">
                {JSON.stringify(operation.defaults, null, 2)}
              </pre>
              {operation.optionDetails.length > 0 && (
                <dl className="space-y-3">
                  {operation.optionDetails.map((option) => (
                    <div key={option.path}>
                      <dt className="font-mono text-[0.8125rem] font-medium">
                        {option.path}
                      </dt>
                      <dd className="text-muted-foreground">
                        {option.description}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {operation.notes.map((note) => (
                <p key={note} className="text-muted-foreground">
                  {note}
                </p>
              ))}
            </div>
          </details>
        ),
      }))}
    />
  )
}
