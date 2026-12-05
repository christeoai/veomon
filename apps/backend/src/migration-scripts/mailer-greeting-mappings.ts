import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { GREETED_EMAIL_MAPPINGS } from "../lib/greeted-emails"

/**
 * Moves the order and customer confirmations onto the project-owned
 * `mail.<event>` names.
 *
 * The mailer resolves a single data path per template variable, so the seeded
 * `first_name: "shipping_address.first_name"` rendered "Hi ," whenever the order
 * address had no name but the customer did. The transactional-email subscriber
 * now resolves the greeting with a fallback and sends the mapping with a
 * `greeting_name` variable, which the rows below point at.
 *
 * The `order.*` / `customer.*` rows are removed so the mailer stops sending a
 * nameless copy; the `mail.*` rows are only seeded when missing, so a mapping
 * customised in Admin > Mailer is left alone.
 */

const MAILER_MODULE = "mailer"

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

export default async function mailerGreetingMappings({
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
      "[Mailer] Module not registered, skipping greeting event mapping fix."
    )
    return
  }

  const orderEvents = new Set(GREETED_EMAIL_MAPPINGS.map((item) => item.order_event))
  const existing = await mailer.listMailerEventMappings({}, { take: 1000 })

  const staleIds = existing
    .filter((mapping) => orderEvents.has(mapping.event_name))
    .map((mapping) => mapping.id)

  if (staleIds.length) {
    await mailer.deleteMailerEventMappings(staleIds)
  }

  const mappedEvents = new Set(
    existing
      .filter((mapping) => !staleIds.includes(mapping.id))
      .map((mapping) => mapping.event_name)
  )
  const missing = GREETED_EMAIL_MAPPINGS.filter(
    (mapping) => !mappedEvents.has(mapping.event_name)
  )

  if (missing.length) {
    await mailer.createMailerEventMappings(
      missing.map((mapping) => ({
        event_name: mapping.event_name,
        template_name: mapping.template_name,
        sender_index: 1,
        subject: mapping.subject,
        template_variables: mapping.template_variables,
        recipient_type: mapping.recipient_type,
        recipient_email: null,
        active: true,
      }))
    )
  }

  logger.info(
    `[Mailer] Order and customer confirmations now resolve the greeting name (removed ${staleIds.length}, seeded ${missing.length}).`
  )
}
