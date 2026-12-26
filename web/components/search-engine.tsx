"use client"

import { useStaticSearch } from "fumadocs-core/search/client/orama-static"
import { useEffect } from "react"

export type SearchState = Pick<
  ReturnType<typeof useStaticSearch>,
  "data" | "error" | "isLoading"
>

/** Renders nothing: it runs the search and reports the state to the dialog. */
export function SearchEngine({
  from,
  search,
  onChange,
}: {
  from: string
  search: string
  onChange: (state: SearchState) => void
}) {
  const { onSearchChange, data, error, isLoading } = useStaticSearch({ from })

  useEffect(() => onSearchChange(search), [onSearchChange, search])
  useEffect(
    () => onChange({ data, error, isLoading }),
    [onChange, data, error, isLoading]
  )

  return null
}
