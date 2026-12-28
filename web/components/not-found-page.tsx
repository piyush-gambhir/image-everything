import Link from "next/link"

import { MarketingHeader } from "@/components/marketing-header"
import { SiteProvider } from "@/components/provider"
import { SiteFooter } from "@/components/site-footer"
import { destinations } from "@/lib/destinations"

/** The website's 404 page, whether or not a layout surrounds it. */
export function NotFoundPage() {
  return (
    <SiteProvider>
      <MarketingHeader destinations={destinations} />
      <main className="wrap flex flex-1 flex-col justify-center py-24">
        <h1 className="display">Page not found</h1>
        <p className="text-soft mt-4 max-w-[34rem] text-lg">
          This address doesn’t match any page. Try{" "}
          <Link href="/tools" className="text-link">
            all the tools
          </Link>
          , read the{" "}
          <Link href="/docs" className="text-link">
            docs
          </Link>{" "}
          or go back to the{" "}
          <Link href="/" className="text-link">
            home page
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </SiteProvider>
  )
}
