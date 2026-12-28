"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export interface UseFetchOptions<T> {
  init?: RequestInit
  parser?: (response: Response) => Promise<T>
  deps?: unknown[]
  immediate?: boolean
  onSuccess?: (data: T) => void
  onError?: (err: unknown) => void
}

export function useFetch<T = unknown>(
  url: string,
  options: UseFetchOptions<T> = {}
) {
  const {
    init,
    parser,
    deps = [],
    immediate = true,
    onSuccess,
    onError,
  } = options
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState<boolean>(immediate)
  const [error, setError] = useState<unknown>(null)
  const abortRef = useRef<AbortController | null>(null)

  // Track equivalent inline options without rebuilding the request from JSON.
  const requestKey = init
    ? JSON.stringify({
        ...init,
        headers: Array.from(new Headers(init.headers)),
        body:
          init.body instanceof FormData
            ? Array.from(init.body.entries())
            : init.body,
      })
    : ""

  const doFetch = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(url, {
        ...init,
        signal: init?.signal
          ? AbortSignal.any([controller.signal, init.signal])
          : controller.signal,
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const parseFn = parser ?? ((res: Response) => res.json() as Promise<T>)
      const result = await parseFn(response)
      if (controller.signal.aborted) return
      setData(result)
      onSuccess?.(result)
    } catch (err) {
      const isAbortError =
        err instanceof DOMException
          ? err.name === "AbortError"
          : typeof err === "object" &&
            err !== null &&
            "name" in err &&
            (err as { name: string }).name === "AbortError"
      if (isAbortError || controller.signal.aborted) return
      setError(err)
      onError?.(err)
    } finally {
      if (abortRef.current === controller) {
        setLoading(false)
      }
    }
  }, [url, init, parser, onSuccess, onError])

  useEffect(() => {
    if (immediate) void doFetch()
    return () => abortRef.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, immediate, requestKey, ...deps])

  return { data, loading, error, refetch: doFetch } as const
}
