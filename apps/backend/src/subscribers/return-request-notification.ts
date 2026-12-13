import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import {
  resolveReturnNotificationRecipients,
  sendReturnRequestNotification,
} from "../lib/return-request-notification-email"
import {
  RETURN_REQUEST_CREATED_EVENT,
  type ReturnRequestCreatedEvent,
} from "../lib/return-request-events"

/**
 * Emails the merchant when a customer submits a return or exchange request.
 * The customer-facing confirmation is a separate mailer event, so this
 * subscriber only handles the store side.
 *
 * A missing SMTP setting or a failed send only writes a warning: the request is
 * already stored and must stay available in Admin > Returns.
 */
export default async function returnRequestNotification({
  event: { data },
  container,
}: SubscriberArgs<ReturnRequestCreatedEvent>): Promise<void> {
  if (!data?.return_request_id) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const recipients = resolveReturnNotificationRecipients()

  if (recipients.length === 0) {
    logger.warn(
      "[return-request] No merchant address to notify. Set RETURN_REQUEST_NOTIFICATION_EMAIL or MAILER_FROM_ADDRESS_1."
    )
    return
  }

  const sent = await sendReturnRequestNotification({
    request: data,
    to: recipients,
  })

  if (sent) {
    logger.info(
      `[return-request] Notification for ${data.return_request_id} was sent.`
    )
  } else {
    logger.warn(
      `[return-request] Notification for ${data.return_request_id} was not sent. Check the MAILER_SMTP_* settings.`
    )
  }
}

export const config: SubscriberConfig = {
  event: RETURN_REQUEST_CREATED_EVENT,
}
