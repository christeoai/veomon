import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getStaleCartDays } from "../../../lib/cart-retention"

/**
 * How many days an untouched cart is kept. The storefront cart page shows this
 * number, and the cleanup job deletes carts after the same window.
 */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ days: getStaleCartDays() })
}
