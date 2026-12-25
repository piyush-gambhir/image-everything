import { act, render, renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ToolResult } from "@/components/tool-workspace/tool-result"
import { useFetch } from "@/hooks/use-fetch"
import { useLocalStorage } from "@/hooks/use-local-storage"
import { useSessionStorage } from "@/hooks/use-session-storage"
import { useWindowSize } from "@/hooks/use-window-size"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  window.localStorage.clear()
  window.sessionStorage.clear()
})

describe("audit bugfix regressions (R2)", () => {
  it("resets state to initialValue when removing localStorage/sessionStorage entries", () => {
    const local = renderHook(() => useLocalStorage("r2-local", "initial"))
    act(() => local.result.current[1]("updated"))
    expect(local.result.current[0]).toBe("updated")
    act(() => local.result.current[2]())
    expect(local.result.current[0]).toBe("initial")

    const session = renderHook(() => useSessionStorage("r2-session", "initial"))
    act(() => session.result.current[1]("updated"))
    expect(session.result.current[0]).toBe("updated")
    act(() => session.result.current[2]())
    expect(session.result.current[0]).toBe("initial")
  })

  it("keeps loading=true for a newer request when an older fetch aborts", async () => {
    let call = 0
    const resolvers: Array<(res: Response) => void> = []
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            call += 1
            resolvers.push(resolve)
          })
      )
    )

    const { result, rerender } = renderHook(
      ({ url }) => useFetch<{ ok: number }>(url),
      { initialProps: { url: "/api/first" } }
    )
    expect(call).toBe(1)
    expect(result.current.loading).toBe(true)

    rerender({ url: "/api/second" })
    expect(call).toBe(2)

    await act(async () => {
      resolvers[0](Response.json({ ok: 1 }))
      await Promise.resolve()
    })
    expect(result.current.loading).toBe(true)

    await act(async () => {
      resolvers[1](Response.json({ ok: 2 }))
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.data).toEqual({ ok: 2 })
  })

  it("renders unique heading ids while keeping #tool-result-heading on the primary result", () => {
    const { container } = render(
      <ToolResult
        result={{
          primary: { kind: "json", data: { a: 1 } },
          auxiliary: { kind: "json", data: { b: 2 } },
          revision: 0,
        }}
        stale={false}
      />
    )
    const primaryHeading = container.querySelector("#tool-result-heading")
    expect(primaryHeading?.textContent?.trim()).toBe("Structured result")
    const ids = Array.from(container.querySelectorAll("[id]")).map(
      (el) => el.id
    )
    expect(ids.length).toBeGreaterThanOrEqual(2)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("updates window size via effect without crashing", async () => {
    const { result } = renderHook(() => useWindowSize())
    await waitFor(() => {
      expect(typeof result.current.width).toBe("number")
      expect(typeof result.current.height).toBe("number")
    })
  })
})
