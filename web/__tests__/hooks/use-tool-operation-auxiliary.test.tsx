import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useToolOperation } from "@/hooks/use-image-operation"

const file = new File(["x"], "source.png", { type: "image/png" })
const input = { kind: "dual", files: [file, file] } as const
const auxiliary = { endpoint: "/diff", kind: "image" } as const

type Request = {
  url: string
  signal: AbortSignal
  resolve: (response: Response) => void
  reject: (cause: Error) => void
}

let requests: Request[]
let created: string[]
let revoked: string[]

const image = () => new Response(new Blob(["pixels"]))

/** Settles a request and lets the hook finish reacting to it. */
const settle = (action: () => void) =>
  act(async () => {
    action()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

function renderOperation(
  props: Partial<Parameters<typeof useToolOperation>[0]> = {}
) {
  let renders = 0
  const hook = renderHook(
    ({ revision }) => {
      renders += 1
      return useToolOperation({
        endpoint: "/numbers",
        resultKind: "json",
        auxiliary,
        ...props,
        revision,
      })
    },
    { initialProps: { revision: 0 } }
  )
  return { ...hook, renders: () => renders }
}

beforeEach(() => {
  requests = []
  created = []
  revoked = []
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (url: string, init: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          requests.push({ url, signal: init.signal!, resolve, reject })
        })
    )
  )
  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => {
      created.push(`blob:${created.length + 1}`)
      return created.at(-1)
    }),
    revokeObjectURL: vi.fn((url: string) => revoked.push(url)),
  })
})

afterEach(() => vi.unstubAllGlobals())

describe("useToolOperation with an auxiliary result", () => {
  it("publishes the primary result before the auxiliary one resolves", async () => {
    const { result } = renderOperation()
    let returned: unknown
    act(() => {
      void result.current.run(input).then((value) => (returned = value))
    })
    await settle(() => requests[0].resolve(Response.json({ mae: 1 })))

    expect(requests.map(({ url }) => url)).toEqual([
      expect.stringContaining("/numbers"),
      expect.stringContaining("/diff"),
    ])
    expect(result.current.status).toBe("running")
    expect(result.current.result).toMatchObject({
      primary: { data: { mae: 1 } },
      auxiliaryState: { status: "pending" },
    })
    expect(returned).toBeUndefined()
    const { primary } = result.current.result!

    await settle(() => requests[1].resolve(image()))
    expect(result.current.status).toBe("success")
    expect(result.current.result?.primary).toBe(primary)
    expect(result.current.result?.auxiliary).toMatchObject({ url: "blob:1" })
    expect(result.current.result?.auxiliaryState).toBeUndefined()
    expect(returned).toBe(result.current.result)
  })

  it("keeps the primary result when the auxiliary one fails, and retries only that", async () => {
    const { result } = renderOperation()
    act(() => void result.current.run(input))
    await settle(() => requests[0].resolve(Response.json({ mae: 1 })))
    await settle(() => requests[1].reject(new Error("dropped")))

    expect(result.current.status).toBe("success")
    expect(result.current.error).toBeNull()
    expect(result.current.result).toMatchObject({
      primary: { data: { mae: 1 } },
      auxiliaryState: { status: "error", problem: { code: "NETWORK_ERROR" } },
    })

    act(() => void result.current.retryAuxiliary(input))
    expect(result.current.isLoading).toBe(true)
    expect(result.current.result?.auxiliaryState?.status).toBe("pending")
    await settle(() => requests[2].resolve(image()))
    expect(requests).toHaveLength(3)
    expect(requests[2].url).toContain("/diff")
    expect(result.current.result).toMatchObject({
      primary: { data: { mae: 1 } },
      auxiliary: { url: "blob:1" },
    })
    expect(result.current.result?.auxiliaryState).toBeUndefined()
  })

  it("keeps the primary result when cancelled in between, and ignores a late response", async () => {
    const { result, rerender } = renderOperation()
    act(() => void result.current.run(input))
    await settle(() => requests[0].resolve(Response.json({ mae: 1 })))

    act(() => result.current.cancel())
    expect(requests[1].signal.aborted).toBe(true)
    expect(result.current.status).toBe("idle")
    const cancelled = result.current.result
    expect(cancelled).toMatchObject({
      primary: { data: { mae: 1 } },
      auxiliaryState: { status: "cancelled" },
    })

    await settle(() => requests[1].resolve(image()))
    expect(result.current.result).toBe(cancelled)
    expect(result.current.status).toBe("idle")
    expect(created).toEqual([])

    // An outdated result must not get an auxiliary result from newer options.
    rerender({ revision: 1 })
    expect(result.current.isStale).toBe(true)
    act(() => void result.current.retryAuxiliary(input))
    expect(requests).toHaveLength(2)
  })

  it("does nothing after unmounting in between", async () => {
    const { result, unmount } = renderOperation({ resultKind: "image" })
    act(() => void result.current.run(input))
    await settle(() => requests[0].resolve(image()))
    unmount()
    expect(requests[1].signal.aborted).toBe(true)
    await settle(() => requests[1].resolve(image()))
    expect(created).toEqual(["blob:1"])
    expect(revoked).toEqual(["blob:1"])
  })

  it("revokes every object URL exactly once across reruns, cancels and unmount", async () => {
    const { result, unmount } = renderOperation({ resultKind: "image" })
    act(() => void result.current.run(input))
    await settle(() => requests[0].resolve(image()))
    await settle(() => requests[1].resolve(image()))
    expect(revoked).toEqual([])

    act(() => void result.current.run(input))
    await settle(() => requests[2].resolve(image()))
    expect(revoked).toEqual(["blob:1", "blob:2"])
    act(() => result.current.cancel())

    act(() => void result.current.run(input))
    await settle(() => requests[4].resolve(image()))
    expect(revoked).toEqual(["blob:1", "blob:2", "blob:3"])
    await settle(() => requests[5].resolve(image()))
    expect(revoked).toHaveLength(3)
    unmount()
    expect(created).toHaveLength(5)
    expect(revoked).toEqual(created)
  })

  it("adds no render for tools without an auxiliary result", async () => {
    const { result, renders } = renderOperation({ auxiliary: undefined })
    expect(renders()).toBe(1)
    act(() => void result.current.run(input))
    expect(renders()).toBe(2)
    await settle(() => requests[0].resolve(Response.json({ mae: 1 })))
    expect(result.current.status).toBe("success")
    expect(renders()).toBe(3)
    expect(requests).toHaveLength(1)
  })
})
