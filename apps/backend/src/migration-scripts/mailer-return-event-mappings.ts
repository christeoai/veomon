import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Moves the return confirmations off `order.return_requested` /
 * `order.return_received`.
 *
 * The mailer hydrates every `order.*` event with the order graph, so those
 * mappings' `status` variable rendered the order status (`completed`) instead of
 * the return's (`requested`, `partially_received`, ...). The
 * return-notification subscriber sends the same two emails against
 * `return.requested` / `return.received`, which the mailer hydrates with the
 * return itself.
 *
 * The order-level rows are removed so the plugin stops sending the wrong
 * status; the return-level rows are only seeded when missing, so a mapping
 * customised in Admin > Mailer is left alone.
 */

const MAILER_MODULE = "mailer"

const STALE_EVENTS = ["order.return_requested", "order.return_received"]

type MailerMapping = {
  id: string
  event_name: string
}

type MailerMappingInput = {
  event_name: string
  template_name: string
  sender_index: number
  subject: string
  template_variables: Record<string, string>
  recipient_type: string
  recipient_email: string | null
  active: boolean
}

type MailerModuleService = {
  listMailerEventMappings: (
    filters?: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<MailerMapping[]>
  createMailerEventMappings: (data: MailerMappingInput[]) => Promise<unknown>
  deleteMailerEventMappings: (ids: string[]) => Promise<unknown>
}

const RETURN_MAPPINGS: MailerMappingInput[] = [
  {
    event_name: "return.requested",
    template_name: "return_requested.html",
    sender_index: 1,
    subject: "Return requested for order #{{ .display_id }}",
    template_variables: {
      first_name: "order.shipping_address.first_name",
      display_id: "order.display_id",
      status: "status",
    },
    recipient_type: "order_email",
    recipient_email: null,
    active: true,
  },
  {
    event_name: "return.received",
    template_name: "refund_confirmed.html",
    sender_index: 1,
    subject: "Refund confirmed for order #{{ .display_id }}",
    template_variables: {
      first_name: "order.shipping_address.first_name",
      display_id: "order.display_id",
      total: "order.total",
    },
    recipient_type: "order_email",
    recipient_email: null,
    active: true,
  },
]

export default async function mailerReturnEventMappings({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  let mailer: MailerModuleService
  try {
    mailer = container.resolve<MailerModuleService>(MAILER_MODULE)
  } catch {
    logger.warn(
      "[Mailer] Module not registered, skipping return event mapping fix."
    )
    return
  }

  const existing = await mailer.listMailerEventMappings({}, { take: 1000 })
  const staleIds = existing
    .filter((mapping) => STALE_EVENTS.includes(mapping.event_name))
    .map((mapping) => mapping.id)

  if (staleIds.length) {
    await mailer.deleteMailerEventMappings(staleIds)
  }

  const mappedEvents = new Set(
    existing
      .filter((mapping) => !staleIds.includes(mapping.id))
      .map((mapping) => mapping.event_name)
  )
  const missing = RETURN_MAPPINGS.filter(
    (mapping) => !mappedEvents.has(mapping.event_name)
  )

  if (missing.length) {
    await mailer.createMailerEventMappings(missing)
  }

  logger.info(
    `[Mailer] Return confirmations now use the return events (removed ${staleIds.length}, seeded ${missing.length}).`
  )
}
