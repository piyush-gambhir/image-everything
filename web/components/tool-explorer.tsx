"use client"
import { Choice } from "@/components/ui/field-controls"

import { Search } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { HAS_SERVER } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CATEGORY_META, TOOL_MANIFEST } from "@/lib/tools/manifest"
import { TOOL_ICON_REGISTRY } from "@/lib/tools/registry"
import { TOOL_CATEGORIES, type ToolCategory } from "@/lib/tools/types"

export function ToolExplorer() {
  const [query, setQuery] = React.useState("")
  const [category, setCategory] = React.useState<ToolCategory | "all">("all")

  const filtered = React.useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return TOOL_MANIFEST.filter((tool) => {
      const matchesCategory = category === "all" || tool.category === category
      const matchesQuery =
        !normalized ||
        [
          tool.title,
          tool.shortTitle,
          tool.description,
          CATEGORY_META[tool.category].label,
          ...tool.keywords,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized)
      return matchesCategory && matchesQuery
    })
  }, [category, query])

  return (
    <div className="directory mx-auto w-full max-w-6xl px-4 py-4 sm:px-8 sm:py-6">
      <header className="product-banner">
        <span className="product-label">Image Everything tools</span>
        <h1 className="display-2">Image tools</h1>

        {!HAS_SERVER && (
          <p className="mt-3 text-sm">
            Use{" "}
            <Link className="underline underline-offset-4" href="/studio">
              Photo studio
            </Link>
            ,{" "}
            <Link className="underline underline-offset-4" href="/convert">
              Convert
            </Link>{" "}
            or{" "}
            <Link
              className="underline underline-offset-4"
              href="/extract-channel"
            >
              Extract channel
            </Link>{" "}
            locally. Other tools require{" "}
            <Link
              className="underline underline-offset-4"
              href="/docs/quickstart"
            >
              your own server
            </Link>
            .
          </p>
        )}
        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search compress, palette, collage…"
            aria-label="Search image tools"
            className="h-12 pl-11 text-base md:text-base"
          />
        </div>
      </header>

      <Choice
        label="Tool category"
        className="mt-3 sm:hidden"
        value={category}
        onChange={(v) => setCategory(v as typeof category)}
        options={[
          { label: "All categories", value: "all" },
          ...TOOL_CATEGORIES.map((item) => ({
            value: item,
            label: CATEGORY_META[item].label,
          })),
        ]}
      />
      <div
        role="group"
        className="mt-5 hidden flex-wrap gap-2 sm:flex"
        aria-label="Filter image tools by category"
      >
        <FilterButton
          active={category === "all"}
          onClick={() => setCategory("all")}
        >
          All
        </FilterButton>
        {TOOL_CATEGORIES.map((item) => (
          <FilterButton
            key={item}
            active={category === item}
            onClick={() => setCategory(item)}
          >
            {CATEGORY_META[item].label}
          </FilterButton>
        ))}
      </div>

      <p
        aria-live="polite"
        className="mt-5 text-sm wrap-anywhere text-muted-foreground"
      >
        {filtered.length} {filtered.length === 1 ? "tool" : "tools"}
        {query ? ` matching “${query}”` : ""}
      </p>

      <div className="mt-4 space-y-10">
        {TOOL_CATEGORIES.map((item) => {
          const tools = filtered.filter((tool) => tool.category === item)
          if (tools.length === 0) return null
          return (
            <section key={item} aria-labelledby={`group-${item}`}>
              <h2
                id={`group-${item}`}
                className="font-semibold tracking-[-0.01em]"
              >
                {CATEGORY_META[item].label}
              </h2>
              <ul className="-mx-3 mt-2 grid sm:grid-cols-2 xl:grid-cols-3">
                {tools.map((tool) => {
                  const Icon = TOOL_ICON_REGISTRY[tool.id]
                  return (
                    <li key={tool.id}>
                      <Link
                        href={`/${tool.slug}`}
                        className="group flex h-full gap-3.5 rounded-xl p-3 transition-colors hover:bg-surface-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted-foreground transition-colors group-hover:text-brand">
                          <Icon
                            className="size-[1.125rem]"
                            strokeWidth={1.75}
                          />
                        </span>
                        <span className="min-w-0">
                          <h3 className="text-[15px] font-medium">
                            {tool.shortTitle}
                          </h3>
                          <span className="mt-0.5 line-clamp-2 text-sm leading-normal text-muted-foreground">
                            {tool.description}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="mt-4 rounded-xl bg-surface-1 px-6 py-14 text-center">
          <p className="font-medium">
            {query ? "No tools match your search" : "No tools in this category"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a shorter search or clear the filters.
          </p>
          <Button
            variant="outline"
            className="mt-5"
            onClick={() => {
              setQuery("")
              setCategory("all")
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
    </div>
  )
}

function FilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="h-9 shrink-0 rounded-lg bg-surface-2 px-3.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-foreground aria-pressed:text-background"
    >
      {children}
    </button>
  )
}
