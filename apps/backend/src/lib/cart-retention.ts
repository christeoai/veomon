/**
 * Reads the cart retention window from STALE_CART_DAYS.
 *
 * The cleanup job and the store endpoint that the cart page reads both call
 * this, so the days the customer sees and the days the job enforces come from
 * one place.
 */
export const DEFAULT_STALE_CART_DAYS = 30

export function getStaleCartDays(): number {
  const configured = Number(process.env.STALE_CART_DAYS)

  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_STALE_CART_DAYS
}
