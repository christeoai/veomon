import type { MedusaContainer } from "@medusajs/framework"
import { sendEventEmailsWorkflow } from "@sam-ael/medusa-plugin-mailer/workflows"

/**
 * Medusa emits `order.return_requested` / `order.return_received` with
 * `{ order_id, return_id }`, and the mailer hydrates every `order.*` event with
 * the order graph. A mapping's `status` variable therefore rendered the order
 * status (`completed`) instead of the return's (`requested`,
 * `partially_received`, ...).
 *
 * The mailer hydrates `return.*` events with the return itself plus its order,
 * so the confirmations are sent through these names: `status` is the return
 * status, while `order.*` paths (display id, total, address) still resolve.
 */
export const RETURN_EMAIL_EVENTS = {
  requested: "return.requested",
  received: "return.received",
} as const

export const RETURN_EMAIL_EVENT_BY_ORDER_EVENT: Record<string, string> = {
  "order.return_requested": RETURN_EMAIL_EVENTS.requested,
  "order.return_received": RETURN_EMAIL_EVENTS.received,
}

export type ReturnEmailResult = {
  sent: number
  skipped: number
}

export async function sendReturnEmail(
  container: MedusaContainer,
  eventName: string,
  returnId: string
): Promise<ReturnEmailResult> {
  const { result } = await sendEventEmailsWorkflow(container).run({
    input: { event_name: eventName, event_data: { id: returnId } },
  })

  return result ?? { sent: 0, skipped: 0 }
}
