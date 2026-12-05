import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MAILER_EVENT_MAPPINGS } from "./mailer-event-mappings"

/**
 * Re-seeds the optional custom domain event mappings (loyalty, wallet,
 * membership) that an earlier cleanup removed. The plugin documents them as
 * host-emitted hooks, so the branded templates stay wired up for whichever
 * module starts sending them.
 *
 * The seed is idempotent by event name, so a manual re-run neither duplicates
 * a row nor re-points a mapping customised in Admin > Mailer.
 */

const MAILER_MODULE = "mailer"

const CUSTOM_EVENTS = [
  "loyalty.points_credited",
  "loyalty.points_debited",
  "wallet.credited",
  "wallet.debited",
  "membership.tier_changed",
]

type MailerMapping = {
  event_name: string
}

type MailerModuleService = {
  listMailerEventMappings: (
    filters?: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<MailerMapping[]>
  createMailerEventMappings: (data: unknown[]) => Promise<unknown>
}

export default async function mailerCustomEventMappings({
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
      "[Mailer] Module not registered, skipping custom event mapping seed."
    )
    return
  }

  const existing = await mailer.listMailerEventMappings({}, { take: 1000 })
  const mappedEvents = new Set(existing.map((item) => item.event_name))

  const missing = MAILER_EVENT_MAPPINGS.filter(
    (item) =>
      CUSTOM_EVENTS.includes(item.event_name) &&
      !mappedEvents.has(item.event_name)
  )

  if (!missing.length) {
    logger.info("[Mailer] Custom event mappings already seeded.")
    return
  }

  await mailer.createMailerEventMappings(missing)
  logger.info(
    `[Mailer] Seeded ${missing.length} custom event mapping(s).`
  )
}
