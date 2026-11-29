import { beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals"
import type { NextRequest } from "next/server"

// next/jest does not hoist jest.mock above the imports, so the route is loaded
// with a dynamic import in beforeAll: that way it captures this mock instead of
// the real revalidateTag, which throws outside a render pass.
jest.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => mockRevalidateTag(...args),
}))

const mockRevalidateTag = jest.fn()

let POST: (request: NextRequest) => Promise<Response>

beforeAll(async () => {
  ;({ POST } = await import("../../app/api/revalidate/route"))
})

const callRoute = (init: { secret?: string; body?: unknown }) => {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  }

  if (init.secret) {
    headers["x-revalidate-secret"] = init.secret
  }

  return POST(
    new Request("http://localhost:8000/api/revalidate", {
      method: "POST",
      headers,
      body: JSON.stringify(init.body ?? {}),
    }) as unknown as NextRequest
  )
}

describe("POST /api/revalidate", () => {
  beforeEach(() => {
    process.env.REVALIDATE_SECRET = "test-secret"
    mockRevalidateTag.mockClear()
  })

  it("rejects a tag outside the allowlist with 400 and purges nothing", async () => {
    const response = await callRoute({
      secret: "test-secret",
      body: { tags: ["products", "productz"] },
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      message: "Unknown cache tag: productz",
    })
    expect(mockRevalidateTag).not.toHaveBeenCalled()
  })

  it("rejects a body without a string tag list", async () => {
    const response = await callRoute({
      secret: "test-secret",
      body: { tags: "products" },
    })

    expect(response.status).toBe(400)
    expect(mockRevalidateTag).not.toHaveBeenCalled()
  })

  it("purges every allowlisted tag", async () => {
    const response = await callRoute({
      secret: "test-secret",
      body: { tags: ["products", "cms-pages"] },
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      revalidated: ["products", "cms-pages"],
    })
    expect(mockRevalidateTag.mock.calls).toEqual([
      ["products", { expire: 0 }],
      ["cms-pages", { expire: 0 }],
    ])
  })

  it("still rejects a wrong secret before reading any tag", async () => {
    const response = await callRoute({
      secret: "wrong",
      body: { tags: ["products"] },
    })

    expect(response.status).toBe(401)
    expect(mockRevalidateTag).not.toHaveBeenCalled()
  })
})
