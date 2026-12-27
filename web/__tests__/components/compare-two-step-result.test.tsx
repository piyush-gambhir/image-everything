import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ToolPageClient } from "@/components/tool-workspace/tool-page-client"
import { getToolById } from "@/lib/tools/manifest"

vi.mock("@/hooks/use-capabilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-capabilities")>()),
  useCapabilities: () => ({ status: "error", data: null, error: "Disabled." }),
}))

let requests: {
  url: string
  resolve: (response: Response) => void
  reject: (cause: Error) => void
}[]

const settle = (action: () => void) =>
  act(async () => {
    action()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

/** The live region of the results; the others belong to the options column. */
const announcement = () => document.querySelector("p.sr-only[role=status]")

async function runUntilNumbers() {
  render(<ToolPageClient tool={getToolById("compare")!} />)
  for (const label of ["reference", "comparison"]) {
    fireEvent.change(screen.getByLabelText(`Choose ${label} image`), {
      target: {
        files: [new File([label], `${label}.png`, { type: "image/png" })],
      },
    })
  }
  expect(announcement()).toBeEmptyDOMElement()
  fireEvent.click(screen.getByRole("button", { name: /^run/i }))
  await settle(() => requests[0].resolve(Response.json({ mae: 1.25 })))
}

beforeEach(() => {
  requests = []
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (url: string) =>
        new Promise<Response>((resolve, reject) => {
          requests.push({ url, resolve, reject })
        })
    )
  )
})

afterEach(() => vi.unstubAllGlobals())

describe("compare results in two steps", () => {
  it("shows and announces the numbers first, then the difference image", async () => {
    await runUntilNumbers()
    expect(screen.getByText("1.25", { selector: "dd" })).toBeVisible()
    expect(
      screen.getByText(/creating the difference image/i)
    ).toBeInTheDocument()
    expect(announcement()).toHaveTextContent(/results are ready/i)
    expect(document.querySelectorAll("#tool-result-heading")).toHaveLength(1)

    await settle(() => requests[1].resolve(new Response(new Blob(["diff"]))))
    expect(screen.getByAltText("Processed image result")).toBeInTheDocument()
    expect(
      screen.queryByText(/creating the difference image/i)
    ).not.toBeInTheDocument()
    expect(announcement()).toHaveTextContent("The difference image is ready.")
  })

  it("keeps the numbers when only the difference image fails, and retries it alone", async () => {
    await runUntilNumbers()
    await settle(() => requests[1].reject(new Error("Failed to fetch")))
    expect(screen.getByText("1.25", { selector: "dd" })).toBeVisible()
    expect(screen.getByRole("alert")).toHaveTextContent(
      /the difference image failed/i
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Retry difference image" })
    )
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await settle(() => requests[2].resolve(new Response(new Blob(["diff"]))))
    expect(requests[2].url).toContain("/analyze/compare/diff")
    expect(screen.getByAltText("Processed image result")).toBeInTheDocument()
    expect(screen.getByText("1.25", { selector: "dd" })).toBeVisible()
  })

  it("offers no retry when the server says it cannot help", async () => {
    await runUntilNumbers()
    await settle(() =>
      requests[1].resolve(
        Response.json(
          { detail: "Too large.", retryable: false },
          { status: 413 }
        )
      )
    )
    expect(screen.getByRole("alert")).toHaveTextContent("Too large.")
    expect(
      screen.queryByRole("button", { name: "Retry difference image" })
    ).not.toBeInTheDocument()
  })

  it("keeps the numbers when cancelled in between", async () => {
    await runUntilNumbers()
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }))
    expect(screen.getByText("1.25", { selector: "dd" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Download JSON" })).toBeEnabled()
    expect(
      screen.getByRole("button", { name: "Create difference image" })
    ).toBeEnabled()
    expect(screen.getByRole("button", { name: /^run/i })).toBeEnabled()
  })

  it("marks the numbers stale when the files change in between", async () => {
    await runUntilNumbers()
    fireEvent.change(screen.getByLabelText("Choose reference image"), {
      target: { files: [new File(["b"], "b.png", { type: "image/png" })] },
    })
    expect(
      screen.getByText(/belongs to an earlier file or option state/i)
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Download JSON" })).toBeDisabled()
    expect(
      screen.queryByText(/difference image was cancelled/i)
    ).not.toBeInTheDocument()
    expect(announcement()).toBeEmptyDOMElement()
  })
})
