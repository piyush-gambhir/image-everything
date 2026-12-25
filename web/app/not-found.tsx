import Link from "next/link"

import { MarketingHeader } from "@/components/marketing-header"

export default function NotFound() {
  return (
    <>
      <MarketingHeader />
      <main className="flex flex-1 flex-col justify-center py-24">
        <div className="site-container">
          <h1 className="display-2">This page does not exist</h1>
          <p className="lead mt-4">
            The address may have changed. All tools are on one page.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/tools" className="btn btn-primary">
              Open the tools
            </Link>
            <Link href="/docs" className="btn btn-secondary">
              Read the docs
            </Link>
          </div>
        </div>
      </main>
    </>
  )
}
