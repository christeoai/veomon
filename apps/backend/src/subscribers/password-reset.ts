import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import {
  buildPasswordResetUrl,
  sendPasswordResetEmail,
} from "../lib/password-reset-email"

/**
 * Sends the storefront password reset link when a customer asks for one.
 *
 * The core route `POST /auth/customer/emailpass/reset-password` always answers
 * 201 and emits `auth.password_reset`; the email is the only place the token
 * appears. Admin user resets emit the same event with `actor_type: "user"`, so
 * only customer requests are mailed from here.
 *
 * The event data is never logged: it carries the reset token.
 */

type PasswordResetEventData = {
  entity_id?: unknown
  actor_type?: unknown
  token?: unknown
}

export default async function passwordReset({
  event: { data },
  container,
}: SubscriberArgs<PasswordResetEventData>): Promise<void> {
  if (data?.actor_type !== "customer") {
    return
  }

  if (typeof data.entity_id !== "string" || typeof data.token !== "string") {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const resetUrl = buildPasswordResetUrl(data.token)

  if (!resetUrl) {
    logger.warn(
      "[password-reset] STOREFRONT_URL is missing or invalid, so the reset link was not sent. Set STOREFRONT_URL to the public storefront origin (HTTPS, or HTTP on localhost)."
    )
    return
  }

  const sent = await sendPasswordResetEmail({
    to: data.entity_id,
    resetUrl,
    storeName: process.env.STORE_NAME,
  })

  if (!sent) {
    logger.warn(
      "[password-reset] The reset email was not sent. Check the MAILER_SMTP_* settings."
    )
  }
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
