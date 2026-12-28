"use client"

import { useEffect } from "react"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Error boundary caught:", error)
  }, [error])

  return (
    <div
      role="alert"
      className="site-container flex flex-1 flex-col items-start justify-center py-24"
    >
      <h1 className="heading-2">This page could not load</h1>
      <p className="lede mt-4">Try again. If it keeps failing, reload.</p>
      {error.digest && (
        <p className="mt-3 font-mono text-sm text-muted-foreground">
          Error ID: {error.digest}
        </p>
      )}
      <button onClick={reset} className="btn btn-primary mt-8 h-11">
        Try again
      </button>
    </div>
  )
}
