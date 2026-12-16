import nodemailer from "nodemailer"

import { buildMailerFromAddress, buildSmtpUrl } from "./smtp-config"
import { ERASURE_TOKEN_TTL_MINUTES } from "./erasure-token"

/**
 * Confirmation email for a customer's account deletion request.
 *
 * The storefront runs behind a region prefix, so the link points at the
 * unprefixed path and the storefront middleware redirects it to the visitor's
 * region, exactly like the password reset link. The transport reuses the
 * store's SMTP settings (`MAILER_SMTP_*`).
 *
 * Nothing here logs the recipient, the token or the confirmation URL.
 */

const ERASURE_PATH = "/delete-account"

const isLoopbackHost = (hostname: string): boolean =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname === "[::1]" ||
  hostname === "::1"

/**
 * Builds the link the customer opens. Returns null when the storefront URL is
 * missing, malformed, credentialed or insecure, so the caller can report a
 * configuration problem instead of sending a broken link.
 */
export const buildErasureConfirmUrl = (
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

    const url = new URL(ERASURE_PATH, base)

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

type ErasureEmailInput = {
  to: string
  confirmUrl: URL
  storeName?: string
}

/**
 * Sends the confirmation email. Returns false when SMTP is not configured or
 * the transport fails, so the route can still answer without leaking delivery
 * state to the caller.
 */
export const sendErasureEmail = async ({
  to,
  confirmUrl,
  storeName,
}: ErasureEmailInput): Promise<boolean> => {
  const connectionUrl = buildSmtpUrl()

  if (!connectionUrl) {
    return false
  }

  const brand = storeName?.trim() || "our store"
  const link = confirmUrl.toString()
  const text = [
    `You asked to delete your ${brand} account and the personal data we hold about you.`,
    "",
    "Open this link to confirm. Nothing is deleted until you do:",
    link,
    "",
    `The link works once and expires in ${ERASURE_TOKEN_TTL_MINUTES} minutes.`,
    "If you did not ask for this, ignore this email. Your account stays as it is.",
  ].join("\n")
  const html = `<main>
  <p>You asked to delete your ${escapeHtml(
    brand
  )} account and the personal data we hold about you.</p>
  <p><a href="${escapeHtml(link)}">Confirm account deletion</a></p>
  <p>Nothing is deleted until you open the link.</p>
  <p>The link works once and expires in ${ERASURE_TOKEN_TTL_MINUTES} minutes.</p>
  <p>If you did not ask for this, ignore this email. Your account stays as it is.</p>
</main>`

  try {
    const transport = nodemailer.createTransport(connectionUrl)

    await transport.sendMail({
      from: buildMailerFromAddress(),
      to,
      subject: `Delete your ${brand} account`,
      text,
      html,
    })

    return true
  } catch {
    return false
  }
}
