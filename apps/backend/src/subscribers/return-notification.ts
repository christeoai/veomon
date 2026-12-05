import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  RETURN_EMAIL_EVENT_BY_ORDER_EVENT,
  sendReturnEmail,
} from "../lib/return-emails"

type ReturnEventData = {
  order_id?: string
  return_id?: string
  id?: string
}

type QueryGraph = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { skip?: number; take?: number }
  }) => Promise<{ data: unknown[] }>
}

const resolveReturnId = async (
  container: SubscriberArgs["container"],
  data: ReturnEventData
): Promise<string | null> => {
  const fromEvent = data.return_id || data.id
  if (fromEvent) {
    return fromEvent
  }

  if (!data.order_id) {
    return null
  }

  const query = container.resolve(
    ContainerRegistrationKeys.QUERY
  ) as unknown as QueryGraph
  const { data: returns } = await query.graph({
    entity: "return",
    fields: ["id"],
    filters: { order_id: data.order_id },
    pagination: { take: 1 },
  })

  return (returns[0] as { id: string } | undefined)?.id ?? null
}

/**
 * The mailer hydrates `order.return_requested` / `order.return_received` with the
 * order, so the return status rendered as the order status. Re-send the same
 * confirmation against the return event, where the mailer loads the return and
 * its order.
 */
export default async function returnNotification({
  event: { name, data },
  container,
}: SubscriberArgs<ReturnEventData>): Promise<void> {
  const emailEvent = RETURN_EMAIL_EVENT_BY_ORDER_EVENT[name]
  if (!emailEvent) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const returnId = await resolveReturnId(container, data)

  if (!returnId) {
    logger.warn(
      `[Mailer] No return found for ${name} (order ${data.order_id ?? "unknown"}).`
    )
    return
  }

  await sendReturnEmail(container, emailEvent, returnId)
}

export const config: SubscriberConfig = {
  event: ["order.return_requested", "order.return_received"],
}
