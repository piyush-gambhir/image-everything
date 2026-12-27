"use client"

import {
  PanelsTopLeft,
  BookOpen,
  ChevronDown,
  LayoutGrid,
  Search,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import * as React from "react"

import { Mark } from "@/components/wordmark"
import { Input } from "@/components/ui/input"
import {
  useSidebar,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { site } from "@/lib/site"
import { CATEGORY_META, TOOL_MANIFEST } from "@/lib/tools/manifest"
import { TOOL_ICON_REGISTRY } from "@/lib/tools/registry"
import { TOOL_CATEGORIES } from "@/lib/tools/types"

export function AppSidebar() {
  const pathname = usePathname()
  const [query, setQuery] = React.useState("")
  const { state, isMobile, setOpenMobile } = useSidebar()
  const currentCategory = TOOL_MANIFEST.find(
    (tool) => pathname?.split("/")[1] === tool.slug
  )?.category
  const [overrides, setOverrides] = React.useState<Record<string, boolean>>({})
  const content = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    content.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: "nearest" })
  }, [pathname, state, query, overrides])
  const normalized = query.trim().toLowerCase()
  const filtered = normalized
    ? TOOL_MANIFEST.filter((tool) =>
        [tool.title, tool.shortTitle, tool.description, ...tool.keywords]
          .join(" ")
          .toLowerCase()
          .includes(normalized)
      )
    : TOOL_MANIFEST

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/" aria-label={`${site.name} home`}>
                <Mark className="size-6! shrink-0" />
                <span className="text-[0.9375rem] font-semibold tracking-[-0.015em]">
                  Image Everything
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="relative group-data-[collapsible=icon]:hidden">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a tool…"
            aria-label="Search sidebar tools"
            className="h-9 bg-surface-2 pl-8 text-sm"
          />
        </div>
      </SidebarHeader>
      <SidebarContent ref={content}>
        <SidebarGroup className="pb-0">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname?.replace(/\/$/, "") === "/studio"}
                tooltip="Photo studio"
              >
                <Link
                  href="/studio"
                  onClick={() => {
                    setOpenMobile(false)
                    setQuery("")
                    setOverrides({})
                  }}
                >
                  <PanelsTopLeft />
                  <span>Photo studio</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname?.replace(/\/$/, "") === "/tools"}
                tooltip="All tools"
              >
                <Link
                  href="/tools"
                  onClick={() => {
                    setOpenMobile(false)
                    setQuery("")
                    setOverrides({})
                  }}
                >
                  <LayoutGrid className="size-4" />
                  <span>All tools</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        {TOOL_CATEGORIES.map((category) => {
          const tools = filtered.filter((tool) => tool.category === category)
          if (tools.length === 0) return null
          const expanded =
            Boolean(normalized) ||
            (!isMobile && state === "collapsed") ||
            (overrides[category] ??
              category === (currentCategory ?? TOOL_CATEGORIES[0]))
          return (
            <SidebarGroup key={category}>
              <SidebarGroupLabel asChild>
                <button
                  type="button"
                  className="rail-toggle group-data-[collapsible=icon]:hidden"
                  aria-expanded={expanded}
                  disabled={!!normalized}
                  onClick={() =>
                    setOverrides((previous) => ({
                      ...previous,
                      [category]: !expanded,
                    }))
                  }
                >
                  {CATEGORY_META[category].label}
                  {!normalized && <ChevronDown className="size-3.5" />}
                </button>
              </SidebarGroupLabel>
              <SidebarGroupContent hidden={!expanded}>
                <SidebarMenu>
                  {tools.map((tool) => {
                    const href = `/${tool.slug}`
                    const isActive =
                      pathname === href || pathname?.startsWith(`${href}/`)
                    const Icon = TOOL_ICON_REGISTRY[tool.id]
                    return (
                      <SidebarMenuItem key={tool.id}>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive}
                          tooltip={tool.shortTitle}
                        >
                          <Link
                            href={href}
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => {
                              setOpenMobile(false)
                              setQuery("")
                              setOverrides({})
                            }}
                          >
                            <Icon className="size-4" />
                            <span>{tool.shortTitle}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
        {filtered.length === 0 && (
          <p className="px-4 py-6 text-center text-xs wrap-anywhere text-muted-foreground group-data-[collapsible=icon]:hidden">
            No tools match “{query}”.
          </p>
        )}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="API reference">
              <Link href="/docs/api-reference">
                <BookOpen className="size-4" />
                <span>API reference</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
