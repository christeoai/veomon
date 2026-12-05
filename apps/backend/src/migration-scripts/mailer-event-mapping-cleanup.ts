import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Removes the mappings seeded for event names Medusa 2.23 never emits: the
 * fulfillment aliases that `shipment.created` / `delivery.created` replaced,
 * and the v1-style return / claim / exchange names that
 * `order.return_requested` / `order.claim_created` / `order.exchange_created`
 * replaced.
 *
 * The optional custom domain events (loyalty, wallet, membership) stay mapped:
 * the plugin documents them as host-emitted hooks, so their templates remain
 * ready for whichever module starts sending them.
 *
 * Medusa records executed migration scripts, so this runs once; the event-name
 * filter also keeps a manual re-run from deleting a mapping that was re-pointed
 * in Admin.
 */

const MAILER_MODULE = "mailer"

const NEVER_EMITTED_EVENTS = [
  // Fulfillment aliases — Medusa emits shipment.created / delivery.created.
  "fulfillment.created",
  "fulfillment.shipment_created",
  "fulfillment.delivery_created",
  // v1-style returns / claims / exchanges — Medusa emits the order.* names.
  "return.created",
  "return.received",
  "claim.created",
  "exchange.created",
]

type MailerMapping = {
  id: string
  event_name: string
}

type MailerModuleService = {
  listMailerEventMappings: (
    filters?: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<MailerMapping[]>
  deleteMailerEventMappings: (ids: string[]) => Promise<unknown>
}

export default async function mailerEventMappingCleanup({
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
      "[Mailer] Module not registered, skipping event mapping cleanup."
    )
    return
  }

  const mappings = await mailer.listMailerEventMappings({}, { take: 1000 })
  const ids = mappings
    .filter((mapping) => NEVER_EMITTED_EVENTS.includes(mapping.event_name))
    .map((mapping) => mapping.id)

  if (!ids.length) {
    logger.info("[Mailer] No stale event mappings to remove.")
    return
  }

  await mailer.deleteMailerEventMappings(ids)
  logger.info(
    `[Mailer] Removed ${ids.length} event mapping(s) for events Medusa never emits.`
  )
}
