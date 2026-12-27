import { choose } from "../choose"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { TOOL_MANIFEST } from "@/lib/tools/manifest"

import { ToolExplorer } from "@/components/tool-explorer"

describe("ToolExplorer", () => {
  it("searches across the shared tool registry", async () => {
    const user = userEvent.setup()
    render(<ToolExplorer />)

    expect(
      screen.getByText(`${TOOL_MANIFEST.length} tools`)
    ).toBeInTheDocument()

    await user.type(
      screen.getByRole("searchbox", { name: /search image tools/i }),
      "camera"
    )

    expect(screen.getByText("1 tool matching “camera”")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "Metadata inspector" })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: "Compress" })
    ).not.toBeInTheDocument()
  })

  it("clears both mobile category and query after an empty search", async () => {
    const user = userEvent.setup()
    render(<ToolExplorer />)
    const category = screen.getByRole("combobox", { name: "Tool category" })
    await choose(user, category, "automation")
    const search = screen.getByRole("searchbox", {
      name: /search image tools/i,
    })
    await user.type(search, "zzzz")
    await user.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(search).toHaveValue("")
    expect(category).toHaveTextContent("All categories")
  })

  it("filters tools by category and keeps tool links accessible", async () => {
    const user = userEvent.setup()
    render(<ToolExplorer />)

    await user.click(screen.getByRole("button", { name: "Automation" }))

    expect(
      screen.getByText(
        `${TOOL_MANIFEST.filter((tool) => tool.category === "automation").length} tools`
      )
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Pipeline/ })).toHaveAttribute(
      "href",
      "/pipeline"
    )
    expect(screen.getByRole("link", { name: /Batch/ })).toHaveAttribute(
      "href",
      "/batch"
    )
  })
})
