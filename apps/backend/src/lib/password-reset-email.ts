import nodemailer from "nodemailer"

import { buildMailerFromAddress, buildSmtpUrl } from "./smtp-config"

/**
 * Password reset email for storefront customers.
 *
 * The event `auth.password_reset` carries a short-lived JWT, and the link must
 * point at the storefront. The transport reuses the store's existing SMTP
 * settings (`MAILER_SMTP_*`), which the mailer plugin and the
 * digital-download-email provider already use, so no second mail account is
 * needed. The URL rules match the digital download emails: HTTPS, or plain
 * HTTP on loopback for local development.
 *
 * Nothing here logs the recipient, the token or the reset URL.
 */

const RESET_PASSWORD_PATH = "/reset-password"

const isLoopbackHost = (hostname: string): boolean =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname === "[::1]" ||
  hostname === "::1"

/**
 * Builds the link that the customer opens. Returns null when the storefront URL
 * is missing, malformed, credentialed or insecure, so the caller can log a
 * configuration warning instead of sending a broken link.
 */
export const buildPasswordResetUrl = (
  token: string,
  storefrontBaseUrl: string | undefined = process.env.STOREFRONT_URL
): URL | null => {
  if (!token || !storefrontBaseUrl) {
    return null
  }

  try {
    const base = new URL(storefrontBaseUrl)
    const allowedProtocol =
      base.protocol === "https:" ||
      (base.protocol === "http:" && isLoopbackHost(base.hostname))

    if (!allowedProtocol || base.username || base.password) {
      return null
    }

    const url = new URL(RESET_PASSWORD_PATH, base)

    if (url.origin !== base.origin) {
      return null
    }

    url.searchParams.set("token", token)
    return url
  } catch {
    return null
  }
}

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")

type PasswordResetEmailInput = {
  to: string
  resetUrl: URL
  storeName?: string
}

/**
 * Sends the reset email. Returns false when SMTP is not configured or the
 * transport fails, so the subscriber can warn without throwing: the API route
 * has already answered 201 and must not reveal delivery state.
 */
export const sendPasswordResetEmail = async ({
  to,
  resetUrl,
  storeName,
}: PasswordResetEmailInput): Promise<boolean> => {
  const connectionUrl = buildSmtpUrl()

  if (!connectionUrl) {
    return false
  }

  const brand = storeName?.trim() || "our store"
  const link = resetUrl.toString()
  const text = [
    `We received a request to reset the password for your ${brand} account.`,
    "",
    "Open this link to choose a new password:",
    link,
    "",
    "The link works once and expires in 15 minutes.",
    "If you did not ask for this, ignore this email. Your password stays the same.",
  ].join("\n")
  const html = `<main>
  <p>We received a request to reset the password for your ${escapeHtml(
    brand
  )} account.</p>
  <p><a href="${escapeHtml(
    link
  )}">Choose a new password</a></p>
  <p>The link works once and expires in 15 minutes.</p>
  <p>If you did not ask for this, ignore this email. Your password stays the same.</p>
</main>`

  try {
    const transport = nodemailer.createTransport(connectionUrl)

    await transport.sendMail({
      from: buildMailerFromAddress(),
      to,
      subject: `Reset your ${brand} password`,
      text,
      html,
    })

    return true
  } catch {
    return false
  }
}
