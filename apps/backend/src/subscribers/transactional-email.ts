import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { GREETED_EMAIL_EVENTS, sendGreetedEmail } from "../lib/greeted-emails"

/**
 * The mailer greets with a single path (`shipping_address.first_name` for
 * orders), which is empty for orders created without a named address while the
 * customer has a name — and for guest customers, whose own record has no name
 * while the order address does. This subscriber re-sends the order and customer
 * confirmations with a resolved greeting name.
 */
export default async function transactionalEmail({
  event: { name, data },
  container,
}: SubscriberArgs<Record<string, unknown>>): Promise<void> {
  await sendGreetedEmail(container, name, data ?? {})
}

export const config: SubscriberConfig = {
  event: GREETED_EMAIL_EVENTS,
}
