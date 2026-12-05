import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { GREETED_EMAIL_MAPPINGS } from "../lib/greeted-emails"

/**
 * Seeds an active mailer event mapping for every event Medusa 2.23 really
 * emits, so the plugin takes over transactional email without any manual setup
 * in Admin > Mailer.
 *
 * Mappings live in the plugin's own table. Medusa records executed migration
 * scripts, so this runs once; the event-name guard also keeps a manual re-run
 * from duplicating an event whose template was re-pointed in Admin.
 */

const MAILER_MODULE = "mailer"

type RecipientType = "customer_email" | "order_email" | "custom"

type MailerEventMappingInput = {
  event_name: string
  template_name: string
  sender_index: number
  subject: string
  template_variables: Record<string, string>
  recipient_type: RecipientType
  recipient_email: string | null
  active: boolean
}

type MailerEventMappingRecord = {
  event_name: string
}

type MailerModuleService = {
  listMailerEventMappings: (
    filters?: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<MailerEventMappingRecord[]>
  createMailerEventMappings: (
    data: MailerEventMappingInput[]
  ) => Promise<unknown>
}

const mapping = (
  event_name: string,
  template_name: string,
  subject: string,
  template_variables: Record<string, string>,
  recipient_type: RecipientType = "order_email"
): MailerEventMappingInput => ({
  event_name,
  template_name,
  sender_index: 1,
  subject,
  template_variables,
  recipient_type,
  recipient_email: null,
  active: true,
})

export const MAILER_EVENT_MAPPINGS: MailerEventMappingInput[] = [
  // Order and customer confirmations — the app hydrates the entity and resolves
  // the greeting name with a fallback (src/lib/greeted-emails.ts), because a
  // single mapping path renders "Hi ," whenever that one field is empty. The
  // mailer renders them under the project event names below.
  ...GREETED_EMAIL_MAPPINGS.map((item) =>
    mapping(
      item.event_name,
      item.template_name,
      item.subject,
      item.template_variables,
      item.recipient_type
    )
  ),

  // Returns — the mailer hydrates `order.*` events with the order graph, so a
  // `status` variable on `order.return_*` rendered the order status. The
  // return-notification subscriber sends these against the return events, which
  // the mailer hydrates with the return itself; `order.*` paths still resolve.
  mapping(
    "return.requested",
    "return_requested.html",
    "Return requested for order #{{ .display_id }}",
    {
      first_name: "order.shipping_address.first_name",
      display_id: "order.display_id",
      status: "status",
    }
  ),
  mapping(
    "return.received",
    "refund_confirmed.html",
    "Refund confirmed for order #{{ .display_id }}",
    {
      first_name: "order.shipping_address.first_name",
      display_id: "order.display_id",
      total: "order.total",
    }
  ),

  // Fulfillment — hydrated with the fulfillment plus its linked order.
  mapping(
    "shipment.created",
    "order_shipped.html",
    "Order #{{ .display_id }} has shipped",
    {
      first_name: "order.shipping_address.first_name",
      display_id: "order.display_id",
      tracking_number: "labels.0.tracking_number",
      tracking_url: "labels.0.tracking_url",
    }
  ),
  mapping(
    "delivery.created",
    "order_delivered.html",
    "Order #{{ .display_id }} delivered",
    {
      first_name: "order.shipping_address.first_name",
      display_id: "order.display_id",
      tracking_number: "labels.0.tracking_number",
    }
  ),

  // Custom domain events — only sent when the app emits these names.
  mapping(
    "loyalty.points_credited",
    "points_credited.html",
    "You earned {{ .amount }} points",
    {
      first_name: "first_name",
      amount: "amount",
      balance: "balance",
      description: "description",
      reference_id: "reference_id",
    }
  ),
  mapping(
    "loyalty.points_debited",
    "points_debited.html",
    "{{ .amount }} points were used",
    {
      first_name: "first_name",
      amount: "amount",
      balance: "balance",
      description: "description",
      reference_id: "reference_id",
    }
  ),
  mapping(
    "wallet.credited",
    "store_credit_credited.html",
    "Store credit added to your account",
    {
      first_name: "first_name",
      amount: "amount",
      balance: "balance",
      description: "description",
      reference_id: "reference_id",
    }
  ),
  mapping(
    "wallet.debited",
    "store_credit_debited.html",
    "Store credit used on your account",
    {
      first_name: "first_name",
      amount: "amount",
      balance: "balance",
      description: "description",
      reference_id: "reference_id",
    }
  ),
  mapping(
    "membership.tier_changed",
    "membership_tier_changed.html",
    "Your membership is now {{ .membership_name }}",
    {
      first_name: "first_name",
      membership_name: "membership_name",
      previous_membership_name: "previous_membership_name",
    }
  ),
]

export default async function mailerEventMappings({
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
      "[Mailer] Module not registered, skipping event mapping seed."
    )
    return
  }

  const existing = await mailer.listMailerEventMappings({}, { take: 1000 })
  const mappedEvents = new Set(existing.map((item) => item.event_name))

  const missing = MAILER_EVENT_MAPPINGS.filter(
    (item) => !mappedEvents.has(item.event_name)
  )

  if (!missing.length) {
    logger.info("[Mailer] Event mappings already seeded.")
    return
  }

  await mailer.createMailerEventMappings(missing)
  logger.info(
    `[Mailer] Seeded ${missing.length} event mapping(s) for transactional email.`
  )
}
