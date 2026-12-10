"use server"

import { sdk } from "@lib/config"

/**
 * Days an untouched cart is kept, read from the backend on every cart page
 * view, so the notice never shows a different number than the cleanup job
 * enforces.
 * Returns null when the backend does not answer.
 */
export const getCartRetentionDays = async (): Promise<number | null> =>
  sdk.client
    .fetch<{ days: number }>(`/store/cart-retention`, {
      method: "GET",
      cache: "no-store",
    })
    .then(({ days }) => (days > 0 ? days : null))
    .catch(() => null)
