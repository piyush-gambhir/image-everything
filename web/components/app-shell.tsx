import Link from "next/link"
import type { ReactNode } from "react"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { HAS_SERVER } from "@/lib/api"

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <SiteHeader />
          {HAS_SERVER ? null : (
            <p className="border-b bg-muted px-4 py-3 text-sm sm:px-8">
              You can look around, but no image server is connected here and
              nothing is uploaded.{" "}
              <Link
                href="/docs/self-hosting"
                className="font-medium underline underline-offset-4"
              >
                Run your own to use the tools
              </Link>
            </p>
          )}
          <div className="flex flex-1 flex-col">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
