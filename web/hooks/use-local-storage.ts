"use client"

import type { Dispatch, SetStateAction } from "react"

import { useStorage } from "./use-storage"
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
  return useStorage("localStorage", key, initialValue, options)
}
