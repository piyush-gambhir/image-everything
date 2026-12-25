import { RootProvider } from "fumadocs-ui/provider/next"
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import SearchDialog from "@/components/search-dialog"
import { Toaster } from "@/components/ui/sonner"
import { env } from "@/env"
import { TOOL_IDS } from "@image-everything/contracts"

import "./globals.css"

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
})
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

const siteUrl = new URL(env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: "Image Everything — every image tool in one place",
    template: "%s · Image Everything",
  },
  description:
    "An open-source image toolkit and REST API for compression, conversion, cropping, resizing, metadata, watermarks, pipelines, and batch jobs.",
  applicationName: "Image Everything",
  authors: [{ name: "Piyush Gambhir" }],
  creator: "Piyush Gambhir",
  keywords: [
    "image compressor",
    "image converter",
    "WebP to PNG",
    "image resize API",
    "Sharp API",
    "open source image tools",
  ],
  openGraph: {
    type: "website",
    siteName: "Image Everything",
    title: "Image Everything — every image tool in one place",
    description: `${TOOL_IDS.length} functional still-image tools and the same versioned REST API for every common image job.`,
    url: siteUrl,
    images: [
      {
        url: "/og.png",
        width: 1731,
        height: 909,
        alt: "Image Everything — Every image job. One clean workspace.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Image Everything — every image tool in one place",
    description: `${TOOL_IDS.length} functional still-image tools and the same versioned REST API for every common image job.`,
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable} font-sans antialiased`}
    >
      <body className="flex min-h-svh flex-col">
        <RootProvider search={{ SearchDialog }}>
          {children}
          <Toaster />
        </RootProvider>
      </body>
    </html>
  )
}
