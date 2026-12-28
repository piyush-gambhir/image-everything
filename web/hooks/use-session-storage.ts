"use client"

import type { Dispatch, SetStateAction } from "react"

import { useStorage } from "./use-storage"
export interface UseSessionStorageOptions<T> {
  serializer?: (value: T) => string
  deserializer?: (value: string) => T
}

export function useSessionStorage<T>(
  key: string,
  initialValue: T | (() => T),
  options: UseSessionStorageOptions<T> = {}
): [T, Dispatch<SetStateAction<T>>, () => void] {
  return useStorage("sessionStorage", key, initialValue, options)
}
