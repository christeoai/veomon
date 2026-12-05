import type { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { fetchEntityData } from "@sam-ael/medusa-plugin-mailer/shared/mailer-runtime"
import { sendEventEmailsWorkflow } from "@sam-ael/medusa-plugin-mailer/workflows"

/**
 * The mailer resolves exactly one data path per template variable, so a greeting
 * mapped to `shipping_address.first_name` renders "Hi ," for an order whose
 * address carries no name but whose customer does (and the reverse for orders
 * created without a named address). A fallback cannot be expressed in a mapping.
 *
 * The project therefore hydrates the entity, resolves the greeting name with a
 * fallback chain and re-sends the mapping through the mailer under a
 * project-owned event (`mail.<event>`) whose payload is used as-is. The mappings
 * point `first_name` at the `greeting_name` this module computes.
 */

export type GreetedEmailRecipient = "order_email" | "customer_email"

export type GreetedEmailMapping = {
  /** Event the mailer mapping is stored under (not a Medusa event). */
  event_name: string
  /** Medusa event the subscriber hydrates the entity from. */
  order_event: string
  template_name: string
  subject: string
  template_variables: Record<string, string>
  recipient_type: GreetedEmailRecipient
}

export const GREETED_EMAIL_MAPPINGS: GreetedEmailMapping[] = [
  {
    order_event: "order.placed",
    event_name: "mail.order.placed",
    template_name: "order_placed.html",
    subject: "Order #{{ .display_id }} confirmed",
    template_variables: {
      first_name: "greeting_name",
      display_id: "display_id",
      total: "total",
    },
    recipient_type: "order_email",
  },
  {
    order_event: "order.completed",
    event_name: "mail.order.completed",
    template_name: "order_completed.html",
    subject: "Order #{{ .display_id }} completed",
    template_variables: {
      first_name: "greeting_name",
      display_id: "display_id",
      total: "total",
    },
    recipient_type: "order_email",
  },
  {
    order_event: "order.canceled",
    event_name: "mail.order.canceled",
    template_name: "order_canceled.html",
    subject: "Order #{{ .display_id }} canceled",
    template_variables: {
      first_name: "greeting_name",
      display_id: "display_id",
    },
    recipient_type: "order_email",
  },
  {
    order_event: "order.updated",
    event_name: "mail.order.updated",
    template_name: "order_updated.html",
    subject: "Order #{{ .display_id }} updated",
    template_variables: {
      first_name: "greeting_name",
      display_id: "display_id",
      status: "status",
    },
    recipient_type: "order_email",
  },
  {
    order_event: "order.fulfillment_created",
    event_name: "mail.order.fulfillment_created",
    template_name: "order_fulfilled.html",
    subject: "Order #{{ .display_id }} is being prepared",
    template_variables: {
      first_name: "greeting_name",
      display_id: "display_id",
    },
    recipient_type: "order_email",
  },
  {
    order_event: "order.fulfillment_canceled",
    event_name: "mail.order.fulfillment_canceled",
    template_name: "order_fulfillment_canceled.html",
    subject: "Fulfillment for order #{{ .display_id }} canceled",
    template_variables: {
      first_name: "greeting_name",
      display_id: "display_id",
    },
    recipient_type: "order_email",
  },
  {
    order_event: "customer.created",
    event_name: "mail.customer.created",
    template_name: "customer_welcome.html",
    subject: "Welcome to {{ .StoreName }}",
    template_variables: { first_name: "greeting_name" },
    recipient_type: "customer_email",
  },
  {
    order_event: "customer.updated",
    event_name: "mail.customer.updated",
    template_name: "customer_updated.html",
    subject: "Your {{ .StoreName }} account was updated",
    template_variables: { first_name: "greeting_name" },
    recipient_type: "customer_email",
  },
]

const MAPPING_BY_ORDER_EVENT = new Map(
  GREETED_EMAIL_MAPPINGS.map((mapping) => [mapping.order_event, mapping])
)

export const GREETED_EMAIL_EVENTS = Array.from(MAPPING_BY_ORDER_EVENT.keys())

/** Used when neither the address nor the customer carries a usable name. */
export const GREETING_FALLBACK = "there"

type NameSource = {
  first_name?: string | null
  last_name?: string | null
  shipping_address?: { first_name?: string | null; last_name?: string | null } | null
  billing_address?: { first_name?: string | null; last_name?: string | null } | null
  customer?: { first_name?: string | null; last_name?: string | null } | null
}

const usableName = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined

/**
 * Orders greet with the shipping address, but an order created without a named
 * address (imports, admin-created or API orders) still has a customer name, and
 * vice versa for guest checkouts where the customer row has no name. Customer
 * events carry the name on the customer itself.
 */
export const resolveGreetingName = (data: NameSource): string =>
  usableName(data.shipping_address?.first_name) ??
  usableName(data.customer?.first_name) ??
  usableName(data.billing_address?.first_name) ??
  usableName(data.first_name) ??
  usableName(data.shipping_address?.last_name) ??
  usableName(data.customer?.last_name) ??
  usableName(data.billing_address?.last_name) ??
  usableName(data.last_name) ??
  GREETING_FALLBACK

export async function sendGreetedEmail(
  container: MedusaContainer,
  eventName: string,
  eventData: Record<string, unknown>
): Promise<void> {
  const mapping = MAPPING_BY_ORDER_EVENT.get(eventName)
  if (!mapping) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const enriched = (await fetchEntityData(
    eventData,
    eventName,
    query,
    logger
  )) as NameSource & Record<string, unknown>

  await sendEventEmailsWorkflow(container).run({
    input: {
      event_name: mapping.event_name,
      event_data: {
        ...enriched,
        greeting_name: resolveGreetingName(enriched),
      },
    },
  })
}
