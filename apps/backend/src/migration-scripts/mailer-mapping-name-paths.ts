import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Guest checkouts create a customer row with no first_name, so mappings that
 * greet with `customer.first_name` render an empty name. The order's shipping
 * address always carries the name, so point those mappings at it.
 *
 * Only rows that still use one of the fragile paths are touched, so mappings
 * customised in Admin > Mailer are left alone.
 */

const MAILER_MODULE = "mailer"

type MailerMapping = {
  id: string
  event_name: string
  template_variables: Record<string, string> | null
}

type MailerModuleService = {
  listMailerEventMappings: (
    filters?: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<MailerMapping[]>
  updateMailerEventMappings: (
    data: { id: string; template_variables: Record<string, string> }[]
  ) => Promise<unknown>
}

const FRAGILE_PATHS = ["customer.first_name", "order.customer.first_name"]

const namePathFor = (eventName: string) =>
  eventName.startsWith("order.")
    ? "shipping_address.first_name"
    : "order.shipping_address.first_name"

export default async function mailerMappingNamePaths({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  let mailer: MailerModuleService
  try {
    mailer = container.resolve<MailerModuleService>(MAILER_MODULE)
  } catch {
    logger.warn("[Mailer] Module not registered, skipping name path fix.")
    return
  }

  const mappings = await mailer.listMailerEventMappings({}, { take: 1000 })
  const patches: { id: string; variables: Record<string, string> }[] = []

  for (const mapping of mappings) {
    const variables = mapping.template_variables ?? {}
    const firstName = variables.first_name

    if (!FRAGILE_PATHS.includes(firstName)) {
      continue
    }

    patches.push({
      id: mapping.id,
      variables: { ...variables, first_name: namePathFor(mapping.event_name) },
    })
  }

  if (!patches.length) {
    logger.info("[Mailer] Event mapping name paths already fixed.")
    return
  }

  await mailer.updateMailerEventMappings(
    patches.map((patch) => ({
      id: patch.id,
      template_variables: patch.variables,
    }))
  )

  logger.info(
    `[Mailer] Fixed the customer name path on ${patches.length} event mapping(s).`
  )
}
