"use client"

import { useEffect, useState, type Dispatch, type SetStateAction } from "react"
import type { UseLocalStorageOptions } from "./use-local-storage"

function resolveInitial<T>(initialValue: T | (() => T)): T {
  return typeof initialValue === "function"
    ? (initialValue as () => T)()
    : initialValue
}

export function useStorage<T>(
  area: "localStorage" | "sessionStorage",
  key: string,
  initialValue: T | (() => T),
  {
    serializer = JSON.stringify,
    deserializer = JSON.parse,
    sync = true,
  }: UseLocalStorageOptions<T>
): [T, Dispatch<SetStateAction<T>>, () => void] {
  function read(): T {
    if (typeof window !== "undefined") {
      try {
        const item = window[area].getItem(key)
        if (item !== null) return deserializer(item)
      } catch (error) {
        console.error(error)
      }
    }
    return resolveInitial(initialValue)
  }
  const [state, setState] = useState(() => ({
    key,
    value: read(),
    write: false,
  }))
  if (state.key !== key) setState({ key, value: read(), write: false })

  useEffect(() => {
    if (!state.write || state.key !== key) return
    try {
      window[area].setItem(key, serializer(state.value))
    } catch (error) {
      console.error(error)
    }
  }, [area, key, serializer, state])

  useEffect(() => {
    if (!sync || area !== "localStorage") return
    const handler = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return
      if (event.key !== key && event.key !== null) return
      try {
        setState({
          key,
          value:
            event.newValue === null
              ? resolveInitial(initialValue)
              : deserializer(event.newValue),
          write: false,
        })
      } catch (error) {
        console.error(error)
      }
    }
    window.addEventListener("storage", handler)
    return () => window.removeEventListener("storage", handler)
  }, [area, key, sync, deserializer, initialValue])

  const set: Dispatch<SetStateAction<T>> = (update) =>
    setState((previous) => ({
      key,
      write: true,
      value:
        typeof update === "function"
          ? (update as (value: T) => T)(previous.value)
          : update,
    }))
  function remove() {
    try {
      window[area].removeItem(key)
    } catch (error) {
      console.error(error)
    }
    setState({ key, value: resolveInitial(initialValue), write: false })
  }
  return [state.value, set, remove]
}
