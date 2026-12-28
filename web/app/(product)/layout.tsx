import { CopyFallback } from "@/components/docs/copy-fallback"
import { RootProvider } from "fumadocs-ui/provider/next"
import type { Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import SearchDialog from "@/components/search-dialog"
import { rootMetadata } from "@/lib/metadata"

import "../globals.css"
import "../design.css"

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
})
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

export const metadata = rootMetadata

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#fbfaf8",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`light ${geist.variable} ${geistMono.variable} font-sans antialiased`}
    >
      <body className="flex min-h-svh flex-col">
        <RootProvider theme={{ enabled: false }} search={{ SearchDialog }}>
          {children}
          <CopyFallback />
        </RootProvider>
      </body>
    </html>
  )
}
