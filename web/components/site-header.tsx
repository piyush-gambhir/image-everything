"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { Button } from "@/components/ui/button"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { getToolBySlug, resolveToolSlug } from "@/lib/tools/manifest"

export function SiteHeader() {
  const currentSlug = (usePathname() ?? "/").split("/").filter(Boolean)[0]
  const resolvedSlug = currentSlug ? resolveToolSlug(currentSlug) : undefined
  const tool = resolvedSlug ? getToolBySlug(resolvedSlug) : undefined

  return (
    <header className="workbar sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 bg-background/90 px-4 backdrop-blur-md sm:px-8">
      <SidebarTrigger className="-ml-1" />
      <nav
        aria-label="Breadcrumb"
        className="min-w-0 truncate text-sm text-muted-foreground"
      >
        {tool ? (
          <>
            <Link href="/tools" className="hover:text-foreground">
              All tools
            </Link>
            <span className="mx-2">/</span>
            <span aria-current="page" className="text-foreground">
              {tool.shortTitle}
            </span>
          </>
        ) : (
          <span aria-current="page">
            {currentSlug === "studio" ? "Photo studio" : "All tools"}
          </span>
        )}
      </nav>
      <div className="ml-auto flex items-center gap-1">
        {currentSlug === "studio" ? (
          <Link href="/tools">All tools</Link>
        ) : (
          <Link href="/studio">Studio</Link>
        )}
        <Button asChild variant="ghost">
          <Link href="/docs">Docs</Link>
        </Button>
      </div>
    </header>
  )
}
