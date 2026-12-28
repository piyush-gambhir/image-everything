import type { Metadata } from "next"

import { NotFoundPage } from "@/components/not-found-page"

export const metadata: Metadata = { title: "Page not found" }

/** For a docs address with no page behind it. */
export default function NotFound() {
  return <NotFoundPage />
}
