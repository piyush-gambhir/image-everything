import Link from "next/link"

import { API_ENDPOINTS } from "@/lib/tools/api-reference"
import { TOOL_MANIFEST } from "@/lib/tools/manifest"
import type { ToolCategory } from "@/lib/tools/types"

export function ToolTable({ category }: { category: ToolCategory }) {
  return (
    <div className="overflow-x-auto">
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
    <div className="not-prose my-6 divide-y rounded-xl border bg-surface-1">
      {API_ENDPOINTS.map((operation) => (
        <details key={operation.key} className="group">
          <summary className="flex cursor-pointer list-none flex-col gap-1 px-4 py-3.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <span className="flex items-baseline gap-2 font-mono text-[0.8125rem] font-medium break-all">
              <span className="text-brand">POST</span>
              {operation.endpoint}
              <span
                aria-hidden="true"
                className="ml-auto text-base leading-none text-muted-foreground transition-transform group-open:rotate-45"
              >
                +
              </span>
            </span>
            <span className="text-sm text-muted-foreground">
              {operation.description}
            </span>
          </summary>
          <div className="space-y-4 border-t bg-surface-2 px-4 py-4 text-sm">
            <p className="text-muted-foreground">
              Takes {operation.inputKind} input and returns{" "}
              {operation.resultKind}. These are the default options:
            </p>
            <pre className="overflow-x-auto rounded-lg border bg-surface-1 p-3 font-mono text-[0.8125rem] leading-relaxed">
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
      ))}
    </div>
  )
}
