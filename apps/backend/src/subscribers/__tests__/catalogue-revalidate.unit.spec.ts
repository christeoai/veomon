import type { SubscriberArgs } from "@medusajs/framework"

const mockRevalidateStorefront = jest.fn()

jest.mock("../../lib/revalidate-storefront", () => ({
  revalidateStorefront: mockRevalidateStorefront,
}))

type SubscriberModule = typeof import("../catalogue-revalidate")

const FLUSH_DELAY_MS = 1500

const dispatch = (subscriber: SubscriberModule, name: string): Promise<void> =>
  subscriber.default({
    event: { name, data: {} },
  } as unknown as SubscriberArgs)

describe("catalogue-revalidate subscriber", () => {
  let subscriber: SubscriberModule

  // Sorted tags of every purge so far: exact equality then also proves that a
  // window sent each domain once instead of one tag per event.
  const purges = (): string[][] =>
    mockRevalidateStorefront.mock.calls.map(([tags]: [string[]]) =>
      [...tags].sort()
    )

  beforeEach(() => {
    // Pending tags and the flush timer live at module scope, so each test needs
    // a fresh module instance to start from an empty queue.
    jest.resetModules()
    jest.useFakeTimers()
    mockRevalidateStorefront.mockClear()

    subscriber = require("../catalogue-revalidate") as SubscriberModule
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  // One event per branch of tagForEvent, including the module-namespaced names.
  it.each([
    ["product.created", "products"],
    ["product-variant.updated", "products"],
    ["inventory.inventory-level.updated", "products"],
    ["price-list.prices_updated", "products"],
    ["product-category.updated", "categories"],
    ["product.product-category.deleted", "categories"],
    ["product-collection.created", "collections"],
    ["product.product-collection.updated", "collections"],
  ])("maps %s to the %s tag", async (eventName, tag) => {
    await dispatch(subscriber, eventName)

    expect(mockRevalidateStorefront).not.toHaveBeenCalled()

    jest.advanceTimersByTime(FLUSH_DELAY_MS)

    expect(mockRevalidateStorefront).toHaveBeenCalledTimes(1)
    expect(mockRevalidateStorefront).toHaveBeenCalledWith([tag])
  })

  it("purges once per window for a batch across all domains", async () => {
    const events = [
      "product.created",
      "product.updated",
      "product-variant.updated",
      "inventory-level.updated",
      "pricing.price.updated",
      "product-category.updated",
      "product.product-category.updated",
      "product-collection.updated",
    ]

    await Promise.all(events.map((name) => dispatch(subscriber, name)))

    jest.advanceTimersByTime(FLUSH_DELAY_MS - 1)
    expect(mockRevalidateStorefront).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1)

    expect(purges()).toEqual([["categories", "collections", "products"]])
  })

  it("flushes one window after the first event, not after the last", async () => {
    await dispatch(subscriber, "product.updated")

    jest.advanceTimersByTime(FLUSH_DELAY_MS - 500)
    await dispatch(subscriber, "product-category.updated")

    jest.advanceTimersByTime(500)

    expect(purges()).toEqual([["categories", "products"]])
  })

  it("starts a new window after a flush and does not resend old tags", async () => {
    await dispatch(subscriber, "product.updated")
    jest.advanceTimersByTime(FLUSH_DELAY_MS)

    await dispatch(subscriber, "product-collection.updated")
    jest.advanceTimersByTime(FLUSH_DELAY_MS)

    expect(purges()).toEqual([["products"], ["collections"]])
  })

  it("subscribes to catalogue events without duplicates", () => {
    const events = subscriber.config.event as string[]

    expect(events.length).toBe(new Set(events).size)
    expect(events).toEqual(
      expect.arrayContaining([
        "inventory-level.updated",
        "price-list.prices_updated",
        "product-category.updated",
        "product-collection.updated",
      ])
    )
  })
})
