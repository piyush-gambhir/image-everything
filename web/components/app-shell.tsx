import Link from "next/link"
import type { ReactNode } from "react"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { HAS_SERVER } from "@/lib/api"

export function AppShell({
  children,
  local = false,
}: {
  children: ReactNode
  local?: boolean
}) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <SiteHeader />
          {HAS_SERVER || local ? null : (
            <p className="bg-surface-2 px-4 py-3 text-sm sm:px-8">
              These tools need an image server.{" "}
              <Link className="underline" href="/studio">
                Edit locally in Studio
              </Link>{" "}
              or{" "}
              <Link
                href="/docs/self-hosting"
                className="font-medium underline underline-offset-4"
              >
                connect your own server
              </Link>
            </p>
          )}
          <div className="flex flex-1 flex-col">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
