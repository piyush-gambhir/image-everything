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
      className="wrap flex flex-1 flex-col items-start justify-center py-24"
    >
      <h1 className="display">This page could not load</h1>
      <p className="text-soft mt-4 text-lg">
        Try again. If it keeps failing, reload.
      </p>
      <button type="button" onClick={reset} className="main-button mt-8">
        Try again
      </button>
    </div>
  )
}
