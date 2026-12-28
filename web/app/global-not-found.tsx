import type { Metadata, Viewport } from "next"

import { NotFoundPage } from "@/components/not-found-page"
import { rootMetadata } from "@/lib/metadata"
import { themeColor } from "@/lib/theme-color"

import "./(site)/site.css"

export const metadata: Metadata = {
  ...rootMetadata,
  title: "Page not found · Image Everything",
}

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: themeColor.dark,
}

export default function GlobalNotFound() {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="flex min-h-svh flex-col">
        <NotFoundPage />
      </body>
    </html>
  )
}
