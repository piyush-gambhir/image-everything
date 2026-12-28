import type { Metadata } from "next"

import { env } from "@/env"

/** The site and the tools have a root layout each. Both start from this. */
export const rootMetadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Image Everything: open-source tools for every image",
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
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: "Image Everything",
    url: "./",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Edit images by hand or by API",
      },
    ],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  robots: { index: true, follow: true },
}
