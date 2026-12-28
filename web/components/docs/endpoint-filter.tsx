"use client"

import { useState, type ReactNode } from "react"
import { Search, X } from "lucide-react"

export function EndpointFilter({
  rows,
}: {
  rows: { key: string; terms: string; content: ReactNode }[]
}) {
  const [query, setQuery] = useState("")
  const words = query.toLowerCase().trim().split(/\s+/)
  const matches = rows.filter((row) =>
    words.every((word) => row.terms.includes(word))
  )
  return (
    <div className="not-prose endpoint-list">
      <div className="bg-raised flex items-center gap-3 rounded-xl px-4">
        <Search size={17} aria-hidden />
        <input
          aria-label="Filter endpoints"
          className="placeholder:text-soft h-12 min-w-0 flex-1 bg-transparent text-base"
          type="text"
          placeholder="Filter by tool or endpoint"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button
            type="button"
            className="grid size-11 place-items-center"
            aria-label="Clear endpoint filter"
            onClick={() => setQuery("")}
          >
            <X size={17} />
          </button>
        )}
      </div>
      <p role="status" className="text-soft my-3 text-sm">
        {matches.length
          ? matches.length + " of " + rows.length + " endpoints"
          : "No endpoints found. Try resize or convert."}
      </p>
      {matches.map((row) => (
        <div key={row.key}>{row.content}</div>
      ))}
    </div>
  )
}
