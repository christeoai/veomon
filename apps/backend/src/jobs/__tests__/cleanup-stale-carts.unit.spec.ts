import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { removeCarts } from "../cleanup-stale-carts"

type Collection = { id: string; status: string }

type Cart = {
  id: string
  shipping_address_id?: string | null
  billing_address_id?: string | null
  payment_collection?: Collection | null
}

type Fakes = {
  sessions: { id: string; payment_collection_id: string }[]
  payments: { id: string; payment_session?: { id: string } }[]
}

/**
 * Builds a container whose services answer from the given fixtures. The payment
 * walk is collection -> sessions -> payments, the same chain the job uses, so a
 * payment row can be faked without a payment provider.
 */
const buildContainer = ({ sessions, payments }: Fakes) => {
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
  const cartService = {
    deleteCarts: jest.fn(async (_ids: string[]) => undefined),
    deleteAddresses: jest.fn(async (_ids: string[]) => undefined),
  }
  const paymentService = {
    listPaymentSessions: jest.fn(
      async (
        filters: { payment_collection_id: string[] },
        _config: unknown
      ) =>
        sessions.filter((session) =>
          filters.payment_collection_id.includes(session.payment_collection_id)
        )
    ),
    listPayments: jest.fn(
      async (filters: { payment_session_id: string[] }, _config: unknown) =>
        payments.filter((payment) =>
          filters.payment_session_id.includes(payment.payment_session?.id ?? "")
        )
    ),
    deletePaymentCollections: jest.fn(async (_ids: string[]) => undefined),
  }
  const link = { dismiss: jest.fn(async (_data: unknown[]) => undefined) }

  const services = new Map<unknown, unknown>([
    [ContainerRegistrationKeys.LOGGER, logger],
    [Modules.CART, cartService],
    [Modules.PAYMENT, paymentService],
    [ContainerRegistrationKeys.LINK, link],
  ])

  const container = {
    resolve: (key: unknown) => {
      if (!services.has(key)) {
        throw new Error(`unexpected resolve: ${String(key)}`)
      }
      return services.get(key)
    },
  } as unknown as MedusaContainer

  return { container, logger, cartService, paymentService, link }
}

describe("cleanup-stale-carts removeCarts", () => {
  // A collection that is not authorized by status: only the payment row can
  // block it, so the test proves the session -> payment walk decides the skip.
  const paidCollection: Collection = { id: "pc_paid", status: "not_paid" }
  const cleanCollection: Collection = { id: "pc_clean", status: "not_paid" }

  it("keeps a cart whose payment session has a payment row", async () => {
    const cart: Cart = {
      id: "cart_paid",
      shipping_address_id: "addr_ship",
      billing_address_id: "addr_bill",
      payment_collection: paidCollection,
    }
    const { container, cartService, paymentService, link } = buildContainer({
      sessions: [{ id: "ps_paid", payment_collection_id: "pc_paid" }],
      payments: [{ id: "pay_1", payment_session: { id: "ps_paid" } }],
    })

    const result = await removeCarts(container, [cart])

    expect(paymentService.listPaymentSessions).toHaveBeenCalledWith(
      { payment_collection_id: ["pc_paid"] },
      expect.objectContaining({ select: expect.any(Array) })
    )
    expect(paymentService.listPayments).toHaveBeenCalledWith(
      { payment_session_id: ["ps_paid"] },
      expect.objectContaining({ select: expect.any(Array) })
    )

    expect(result).toEqual({
      carts: 0,
      addresses: 0,
      collections: 0,
      skippedCartIds: ["cart_paid"],
    })

    // Nothing that belongs to the skipped cart may be touched.
    expect(cartService.deleteCarts).not.toHaveBeenCalled()
    expect(cartService.deleteAddresses).not.toHaveBeenCalled()
    expect(paymentService.deletePaymentCollections).not.toHaveBeenCalled()
    expect(link.dismiss).not.toHaveBeenCalled()
  })

  it("deletes only the unpaid cart when a paid cart shares the batch", async () => {
    const paid: Cart = {
      id: "cart_paid",
      payment_collection: paidCollection,
    }
    const clean: Cart = {
      id: "cart_clean",
      shipping_address_id: "addr_clean",
      payment_collection: cleanCollection,
    }
    const { container, cartService, paymentService, link } = buildContainer({
      sessions: [
        { id: "ps_paid", payment_collection_id: "pc_paid" },
        { id: "ps_clean", payment_collection_id: "pc_clean" },
      ],
      payments: [{ id: "pay_1", payment_session: { id: "ps_paid" } }],
    })

    const result = await removeCarts(container, [paid, clean])

    expect(result).toEqual({
      carts: 1,
      addresses: 1,
      collections: 1,
      skippedCartIds: ["cart_paid"],
    })

    expect(cartService.deleteCarts).toHaveBeenCalledWith(["cart_clean"])
    expect(cartService.deleteAddresses).toHaveBeenCalledWith(["addr_clean"])
    expect(paymentService.deletePaymentCollections).toHaveBeenCalledWith([
      "pc_clean",
    ])
    expect(link.dismiss).toHaveBeenCalledWith([
      expect.objectContaining({
        cart: { cart_id: "cart_clean" },
      }),
    ])
  })

  it("deletes a cart whose session never produced a payment", async () => {
    const cart: Cart = {
      id: "cart_unpaid",
      payment_collection: cleanCollection,
    }
    const { container, cartService, paymentService, link } = buildContainer({
      sessions: [{ id: "ps_clean", payment_collection_id: "pc_clean" }],
      payments: [],
    })

    const result = await removeCarts(container, [cart])

    expect(result).toEqual({
      carts: 1,
      addresses: 0,
      collections: 1,
      skippedCartIds: [],
    })
    expect(cartService.deleteCarts).toHaveBeenCalledWith(["cart_unpaid"])
    expect(paymentService.deletePaymentCollections).toHaveBeenCalledWith([
      "pc_clean",
    ])
    expect(link.dismiss).toHaveBeenCalledTimes(1)
  })
})
