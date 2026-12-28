import type { Metadata } from "next"
import Link from "next/link"

import styles from "./not-found.module.css"

export const metadata: Metadata = { title: "Page not found" }

/**
 * For an address that could have been a tool. Wrong docs addresses get (site)/not-found, and
 * all others get global-not-found.
 */
export default function NotFound() {
  return (
    <main className={styles.page}>
      <h1>Page not found</h1>
      <p>
        This address doesn’t match any tool. Try{" "}
        <Link href="/tools">all the tools</Link> or go back to the{" "}
        <Link href="/">home page</Link>.
      </p>
    </main>
  )
}
