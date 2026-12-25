"use client"

import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react"

export interface UseLocalStorageOptions<T> {
  serializer?: (value: T) => string
  deserializer?: (value: string) => T
  sync?: boolean
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T | (() => T),
  options: UseLocalStorageOptions<T> = {}
): [T, Dispatch<SetStateAction<T>>, () => void] {
  const {
    serializer = JSON.stringify,
    deserializer = JSON.parse as (v: string) => T,
    sync = true,
  } = options

  const readValue = (): T => {
    if (typeof window === "undefined") {
      return typeof initialValue === "function"
        ? (initialValue as () => T)()
        : initialValue
    }
    try {
      const item = window.localStorage.getItem(key)
      if (item == null) {
        return typeof initialValue === "function"
          ? (initialValue as () => T)()
          : initialValue
      }
      return deserializer(item)
    } catch (error) {
      console.error(error)
      return typeof initialValue === "function"
        ? (initialValue as () => T)()
        : initialValue
    }
  }

  const [storedValue, setStoredValue] = useState<T>(readValue)

  const isMountedRef = useRef(false)

  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true
      return
    }

    try {
      const serialized = serializer(storedValue)
      window.localStorage.setItem(key, serialized)
    } catch (error) {
      console.error("useLocalStorage write error:", error)
    }
  }, [key, storedValue, serializer])

  useEffect(() => {
    if (!sync) return

    const handler = (e: StorageEvent) => {
      if (e.key !== key) return

      if (e.newValue === null) {
        setStoredValue(
          typeof initialValue === "function"
            ? (initialValue as () => T)()
            : initialValue
        )
        return
      }

      try {
        const next = deserializer(e.newValue)
        setStoredValue(next)
      } catch (err) {
        console.error("useLocalStorage sync error:", err)
      }
    }

    window.addEventListener("storage", handler)
    return () => window.removeEventListener("storage", handler)
  }, [key, deserializer, sync, initialValue])

  const remove = () => {
    try {
      window.localStorage.removeItem(key)
      setStoredValue(initialValue)
    } catch (error) {
      console.error(error)
    }
  }

  return [storedValue, setStoredValue, remove]
}
