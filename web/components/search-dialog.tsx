"use client"

import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from "fumadocs-ui/components/dialog/search"
import { useEffect, useState } from "react"

import type { SearchEngine, SearchState } from "@/components/search-engine"
import { asset } from "@/lib/asset"

/**
 * The index is downloaded and searched in the browser. The search code is too:
 * it is large and few visits search, so it loads when the dialog first opens.
 */
export default function StaticSearchDialog(props: SharedProps) {
  const [search, setSearch] = useState("")
  const [state, setState] = useState<SearchState>({ isLoading: true })
  const [Engine, setEngine] = useState<typeof SearchEngine | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!props.open || Engine) return
    let active = true
    import("@/components/search-engine").then(
      (module) => active && setEngine(() => module.SearchEngine),
      (error: Error) => active && setState({ error, isLoading: false })
    )
    return () => {
      active = false
    }
  }, [props.open, Engine, retry])

  function onSearchChange(value: string) {
    if (state.error && !state.isLoading) {
      setRetry(Date.now())
      setState({ ...state, isLoading: true })
    }
    setSearch(value)
  }

  return (
    <SearchDialog
      search={search}
      onSearchChange={onSearchChange}
      data={state.data}
      error={search ? state.error : undefined}
      isLoading={search !== "" && state.isLoading}
      {...props}
    >
      {Engine && (
        <Engine
          // A failed download is remembered by its URL, so a retry needs a new one.
          from={asset("/api/search") + (retry ? `?retry=${retry}` : "")}
          search={search}
          onChange={setState}
        />
      )}
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  )
}
