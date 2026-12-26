import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FrameworkProvider } from "fumadocs-core/framework"
import { SearchProvider } from "fumadocs-ui/contexts/search"
import {
  FullSearchTrigger,
  SearchTrigger,
} from "fumadocs-ui/layouts/shared/slots/search-trigger"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import StaticSearchDialog from "@/components/search-dialog"
import type { SearchEngine } from "@/components/search-engine"

const download = vi.fn<() => Promise<void>>()

const FakeEngine: typeof SearchEngine = ({ search, onChange }) => {
  useEffect(() => {
    const items = [
      {
        id: "1",
        type: "page" as const,
        url: "/x",
        content: search,
        hastContent: {
          type: "root" as const,
          children: [{ type: "text" as const, value: `Found ${search}` }],
        },
      },
    ]
    onChange({
      isLoading: false,
      data: search ? { query: search, items } : undefined,
      error: undefined,
    })
  }, [search, onChange])
  return null
}

function openPage() {
  render(
    <FrameworkProvider
      usePathname={usePathname}
      useRouter={useRouter}
      useParams={() => ({})}
    >
      <SearchProvider SearchDialog={StaticSearchDialog}>
        <FullSearchTrigger />
        <SearchTrigger />
      </SearchProvider>
    </FrameworkProvider>
  )
  return userEvent.setup()
}

describe("search dialog", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
    download.mockReset().mockResolvedValue(undefined)
    vi.resetModules()
    vi.doMock("@/components/search-engine", async () => {
      await download()
      return { SearchEngine: FakeEngine }
    })
  })

  it("downloads the search code on first use only", async () => {
    const user = openPage()
    expect(download).not.toHaveBeenCalled()

    await user.keyboard("{Control>}k{/Control}")
    await user.type(await screen.findByRole("combobox"), "crop")
    expect(await screen.findByText("Found crop")).toBeInTheDocument()

    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull())
    await user.keyboard("{Control>}k{/Control}")
    await screen.findByRole("combobox")
    expect(download).toHaveBeenCalledOnce()
  })

  it.each([
    ["the search bar", 0],
    ["the search icon", 1],
  ])("opens from %s and gives focus back on close", async (_, index) => {
    const user = openPage()
    const trigger = screen.getAllByRole("button")[index]!

    await user.click(trigger)
    const input = await screen.findByRole("combobox")
    await waitFor(() => expect(input).toHaveFocus())

    await user.keyboard("{Escape}")
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("keeps what was typed while the search code downloads", async () => {
    let finish = () => {}
    download.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const user = openPage()

    await user.keyboard("{Control>}k{/Control}")
    await user.type(await screen.findByRole("combobox"), "crop")
    expect(screen.queryByText(/found/i)).toBeNull()

    finish()
    expect(await screen.findByText("Found crop")).toBeInTheDocument()
  })

  it("reports a failed download and tries again on the next key", async () => {
    download.mockRejectedValue(new Error("Failed to load chunk"))
    const user = openPage()

    await user.keyboard("{Control>}k{/Control}")
    const input = await screen.findByRole("combobox")
    await user.type(input, "c")
    expect(await screen.findByText("Search failed")).toBeInTheDocument()

    download.mockResolvedValue(undefined)
    await user.type(input, "rop")
    expect(await screen.findByText("Found crop")).toBeInTheDocument()
    expect(screen.queryByText("Search failed")).toBeNull()
  })
})
