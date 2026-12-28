import type { Viewport } from "next"

import { CopyFallback } from "@/components/docs/copy-fallback"
import { rootMetadata } from "@/lib/metadata"
import { themeColor } from "@/lib/theme-color"

import "./site.css"

export const metadata = rootMetadata

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: themeColor.dark,
}

/** The website and its docs. The studio and the tools have their own layout and styles. */
export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // Every page arrives dark. Only the docs may switch, before the first paint.
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="flex min-h-svh flex-col">
        {children}
        <CopyFallback />
      </body>
    </html>
  )
}
