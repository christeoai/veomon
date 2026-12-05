import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { RETURN_EMAIL_EVENTS, sendReturnEmail } from "../lib/return-emails"

/**
 * Replays the two return confirmations for one return, rendering them from the
 * return itself rather than the order.
 *
 *   medusa exec ./src/scripts/resend-return-emails.ts <return-id|order-id>
 *
 * Without an argument the most recent non-canceled return is used.
 */

type ReturnRow = {
  id: string
  status: string
  order_id: string
  order?: { display_id?: number | null; email?: string | null } | null
}

type QueryGraph = {
  graph: (input: {
    entity: string
    fields: string[]
    pagination?: { take?: number; order?: Record<string, string> }
  }) => Promise<{ data: ReturnRow[] }>
}

export default async function resendReturnEmails({
  container,
  args,
}: {
  container: MedusaContainer
  args?: string[]
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(
    ContainerRegistrationKeys.QUERY
  ) as unknown as QueryGraph
  const target = args?.[0]

  const { data: returns } = await query.graph({
    entity: "return",
    fields: [
      "id",
      "status",
      "order_id",
      "order.display_id",
      "order.email",
    ],
    pagination: { take: 100, order: { created_at: "DESC" } },
  })

  const ret = target
    ? returns.find(
        (item) =>
          item.id === target ||
          item.order_id === target ||
          String(item.order?.display_id ?? "") === target
      )
    : returns.find((item) => item.status !== "canceled")

  if (!ret) {
    logger.warn(`[Mailer] No return found${target ? ` for ${target}` : ""}.`)
    return
  }

  logger.info(
    `[Mailer] Replaying return confirmations for return ${ret.id} (status: ${ret.status}, order #${ret.order?.display_id ?? "-"}).`
  )

  for (const eventName of Object.values(RETURN_EMAIL_EVENTS)) {
    const { sent, skipped } = await sendReturnEmail(container, eventName, ret.id)
    logger.info(`[Mailer] ${eventName}: sent ${sent}, skipped ${skipped}.`)
  }
}
