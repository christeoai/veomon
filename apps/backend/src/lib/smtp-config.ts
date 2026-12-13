/**
 * SMTP settings shared by every mail path in the backend.
 *
 * The variables belong to the mailer plugin (`MAILER_SMTP_*`,
 * `MAILER_FROM_*`), which reads them itself. This module describes them for the
 * parts of the app that build their own transport: the notification provider in
 * medusa-config.ts and the password reset email.
 *
 * Keep both callers on these helpers: a single place to change means a change
 * cannot land on one mail path and miss the other.
 */

export const buildSmtpUrl = (
  env: NodeJS.ProcessEnv = process.env
): string | undefined => {
  const host = env.MAILER_SMTP_HOST

  if (!host) {
    return undefined
  }

  const port = env.MAILER_SMTP_PORT || "587"
  const user = env.MAILER_SMTP_USER
  const credentials = user
    ? `${encodeURIComponent(user)}:${encodeURIComponent(
        env.MAILER_SMTP_PASS || ""
      )}@`
    : ""
  const secure = env.MAILER_SMTP_SECURE === "true" ? "?secure=true" : ""

  return `smtp://${credentials}${host}:${port}${secure}`
}

export const buildMailerFromAddress = (
  env: NodeJS.ProcessEnv = process.env
): string => {
  const address = env.MAILER_FROM_ADDRESS_1 || "no-reply@localhost"
  const name = env.MAILER_FROM_NAME_1

  return name ? `${name} <${address}>` : address
}
