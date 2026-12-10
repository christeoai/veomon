/**
 * Deletes carts that were never completed and have not changed for
 * STALE_CART_DAYS days (30 by default).
 *
 * A cart only becomes an order after payment succeeds, so an abandoned
 * checkout leaves a cart behind forever: the cart row, its line items, tax
 * lines, shipping methods, addresses, and often a payment collection with a
 * payment session. This job is the only thing that removes them.
 *
 * The delete is a hard delete through the cart module, so the rows are gone
 * and the space can be reused. The cart model cascades the delete to items
 * and shipping methods, and line items cascade to their adjustments and tax
 * lines. Addresses and payment records are NOT cascaded (checked against the
 * database), so the job deletes them itself.
 *
 * Safety rules:
 * - only carts with `completed_at` null are touched, so no order loses its
 *   source cart;
 * - the cutoff uses `updated_at`, so a cart someone is still using stays;
 * - a cart whose payment collection has a payment row, or whose collection is
 *   authorized, is left alone and logged. That is money the store may still
 *   hold, and a person has to look at it;
 * - the payment collection is deleted only after the cart, and deleting it
 *   cascades to its payment sessions;
 * - the cart to payment collection link row is dismissed explicitly, because
 *   the link table has no foreign key to either side;
 * - carts are deleted in batches, and a failing batch is logged and stops the
 *   run instead of throwing, so the next schedule retries it;
 * - a batch that holds only skipped carts does not stop the run: those ids are
 *   excluded from the next query, so the loop reaches older carts too;
 * - one run deletes at most STALE_CART_MAX_PER_RUN carts (2000 by default), so
 *   a large backlog is spread over several nights instead of locking the
 *   database and the process for a long time.
 */
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

import { getStaleCartDays } from "../lib/cart-retention"

const DEFAULT_MAX_PER_RUN = 2000
const BATCH_SIZE = 200

/** Collection statuses that mean the store is waiting for or holds money. */
const MONEY_STATUSES = new Set(["authorized", "partially_authorized"])

type StaleCart = {
  id: string
  shipping_address_id?: string | null
  billing_address_id?: string | null
  payment_collection?: { id: string; status: string } | null
}

type RemovalResult = {
  carts: number
  addresses: number
  collections: number
  skippedCartIds: string[]
}

/**
 * Deletes the given carts with their addresses, payment collections, payment
 * sessions and link rows. Carts that still hold a payment are skipped.
 *
 * Exported so a one-off script can run the same deletion on one cart.
 */
export async function removeCarts(
  container: MedusaContainer,
  carts: StaleCart[]
): Promise<RemovalResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const cartService = container.resolve(Modules.CART)
  const paymentService = container.resolve(Modules.PAYMENT)
  const link = container.resolve(ContainerRegistrationKeys.LINK) as {
    dismiss: (data: unknown[]) => Promise<unknown>
  }

  const collections = carts
    .map((cart) => cart.payment_collection)
    .filter((collection): collection is { id: string; status: string } =>
      Boolean(collection)
    )

  // Payments hang off sessions, not off the collection, so walk the chain to
  // find out whether any money was taken for these collections.
  const collectionIds = collections.map((collection) => collection.id)
  const sessions = collectionIds.length
    ? await paymentService.listPaymentSessions(
        { payment_collection_id: collectionIds },
        { select: ["id", "payment_collection_id"] }
      )
    : []
  const sessionIds = sessions.map((session) => session.id)
  const payments = sessionIds.length
    ? await paymentService.listPayments(
        { payment_session_id: sessionIds },
        { select: ["id", "payment_session.id"] }
      )
    : []
  const paidSessionIds = new Set(
    payments.map((payment) => payment.payment_session?.id)
  )
  // A collection blocks its cart when it is authorized or when one of its
  // sessions has a payment row.
  const blockedCollectionIds = new Set(
    collections
      .filter((collection) => MONEY_STATUSES.has(collection.status))
      .map((collection) => collection.id)
  )
  for (const session of sessions) {
    if (paidSessionIds.has(session.id)) {
      blockedCollectionIds.add(session.payment_collection_id)
    }
  }

  const removable: StaleCart[] = []
  const skippedCartIds: string[] = []

  for (const cart of carts) {
    const collection = cart.payment_collection
    if (collection && blockedCollectionIds.has(collection.id)) {
      skippedCartIds.push(cart.id)
    } else {
      removable.push(cart)
    }
  }

  const cartIds = removable.map((cart) => cart.id)
  // Shipping and billing often point at the same address row.
  const addressIds = [
    ...new Set(
      removable
        .flatMap((cart) => [cart.shipping_address_id, cart.billing_address_id])
        .filter((id): id is string => Boolean(id))
    ),
  ]
  const cartCollections = removable.flatMap((cart) =>
    cart.payment_collection
      ? [{ cart_id: cart.id, collection_id: cart.payment_collection.id }]
      : []
  )
  const removableCollectionIds = cartCollections.map(
    (collection) => collection.collection_id
  )

  if (cartIds.length) {
    await cartService.deleteCarts(cartIds)
  }

  if (addressIds.length) {
    await cartService.deleteAddresses(addressIds)
  }

  if (removableCollectionIds.length) {
    // Deleting a collection cascades to its payment sessions. There is no
    // payment row on these collections, so nothing paid is lost.
    await paymentService.deletePaymentCollections(removableCollectionIds)

    try {
      await link.dismiss(
        cartCollections.map((collection) => ({
          [Modules.CART]: { cart_id: collection.cart_id },
          [Modules.PAYMENT]: {
            payment_collection_id: collection.collection_id,
          },
        }))
      )
    } catch (error) {
      logger.warn(
        `[cleanup-stale-carts] could not dismiss cart payment links: ${
          (error as Error).message
        }`
      )
    }
  }

  return {
    carts: cartIds.length,
    addresses: addressIds.length,
    collections: removableCollectionIds.length,
    skippedCartIds,
  }
}

export default async function cleanupStaleCartsJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const staleDays = getStaleCartDays()

  const configuredMax = Number(process.env.STALE_CART_MAX_PER_RUN)
  const maxPerRun =
    Number.isFinite(configuredMax) && configuredMax > 0
      ? Math.floor(configuredMax)
      : DEFAULT_MAX_PER_RUN

  const cutoff = new Date(Date.now() - staleDays * 24 * 60 * 60 * 1000)
  // Skipped carts still match the filter, so keep them out of the next query
  // or the loop would fetch the same carts again.
  const skippedCartIds: string[] = []
  let removed = 0

  logger.info(
    `[cleanup-stale-carts] removing unfinished carts untouched since ${cutoff.toISOString()}, at most ${maxPerRun} this run`
  )

  try {
    while (removed < maxPerRun) {
      const batchSize = Math.min(BATCH_SIZE, maxPerRun - removed)

      const { data: carts } = await query.graph({
        entity: "cart",
        fields: [
          "id",
          "shipping_address_id",
          "billing_address_id",
          "payment_collection.id",
          "payment_collection.status",
        ],
        filters: {
          completed_at: null,
          updated_at: { $lt: cutoff },
          ...(skippedCartIds.length ? { id: { $nin: skippedCartIds } } : {}),
        },
        pagination: {
          take: batchSize,
          skip: 0,
        },
      })

      if (!carts.length) {
        break
      }

      const result = await removeCarts(container, carts as StaleCart[])

      removed += result.carts
      skippedCartIds.push(...result.skippedCartIds)

      logger.info(
        `[cleanup-stale-carts] deleted ${result.carts} carts, ${result.addresses} addresses, ${result.collections} payment collections`
      )

      if (result.skippedCartIds.length) {
        logger.warn(
          `[cleanup-stale-carts] kept ${result.skippedCartIds.length} carts that still hold a payment: ${result.skippedCartIds.join(", ")}`
        )
      }

      // A full batch means there may be more carts behind it. A batch that was
      // all skipped still counts as progress: every cart in it was either
      // deleted or excluded from the next query.
      if (carts.length < batchSize) {
        break
      }
    }

    if (removed >= maxPerRun) {
      logger.info(
        `[cleanup-stale-carts] hit the ${maxPerRun} cart limit, the rest waits for the next run`
      )
    }

    logger.info(
      `[cleanup-stale-carts] done, deleted ${removed} carts, kept ${skippedCartIds.length} carts with a payment`
    )
  } catch (error) {
    logger.error(
      `[cleanup-stale-carts] stopped after ${removed} carts: ${
        (error as Error).message
      }`
    )
  }
}

export const config = {
  name: "cleanup-stale-carts",
  schedule: "0 3 * * *",
}
