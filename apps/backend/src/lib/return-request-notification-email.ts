import nodemailer from "nodemailer"

import type { ReturnRequestCreatedEvent } from "./return-request-events"
import { buildMailerFromAddress, buildSmtpUrl } from "./smtp-config"

/**
 * Merchant notification for a new return or exchange request.
 *
 * The email reuses the store's existing SMTP settings (`MAILER_SMTP_*`) and is
 * sent directly instead of through the mailer plugin: the plugin only sends
 * mapped events, and this notification has no customer-facing template.
 *
 * The recipient comes from `RETURN_REQUEST_NOTIFICATION_EMAIL` (comma-separated
 * addresses allowed), falling back to the store's from address so a configured
 * mailer starts notifying without extra setup.
 *
 * Nothing here logs a recipient or the customer's address.
 */

const ADMIN_RETURNS_PATH = "/return-requests"

const isLoopbackHost = (hostname: string): boolean =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname === "[::1]" ||
  hostname === "::1"

/**
 * Builds the link to Admin > Returns. Returns null when `MEDUSA_BACKEND_URL` is
 * missing, malformed, credentialed or insecure, so the email can still go out
 * without a broken link.
 */
export const buildReturnsAdminUrl = (
  env: NodeJS.ProcessEnv = process.env
): URL | null => {
  const baseUrl = env.MEDUSA_BACKEND_URL

  if (!baseUrl) {
    return null
  }

  try {
    const base = new URL(baseUrl)
    const allowedProtocol =
      base.protocol === "https:" ||
      (base.protocol === "http:" && isLoopbackHost(base.hostname))

    if (!allowedProtocol || base.username || base.password) {
      return null
    }

    const configuredPath = (env.MEDUSA_ADMIN_PATH || "/app").trim()
    const adminPath = configuredPath.startsWith("/")
      ? configuredPath
      : `/${configuredPath}`
    const url = new URL(
      `${adminPath.replace(/\/+$/, "")}${ADMIN_RETURNS_PATH}`,
      base
    )

    if (url.origin !== base.origin) {
      return null
    }

    return url
  } catch {
    return null
  }
}

/**
 * Returns the merchant addresses that receive the notification. Several
 * addresses can be separated by a comma or a semicolon.
 */
export const resolveReturnNotificationRecipients = (
  env: NodeJS.ProcessEnv = process.env
): string[] => {
  const raw = (
    env.RETURN_REQUEST_NOTIFICATION_EMAIL ||
    env.MAILER_FROM_ADDRESS_1 ||
    ""
  ).trim()

  if (!raw) {
    return []
  }

  return [
    ...new Set(
      raw
        .split(/[,;]/)
        .map((value) => value.trim())
        .filter((value) => value.includes("@"))
    ),
  ]
}

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")

const orderLabel = (request: ReturnRequestCreatedEvent): string =>
  request.order_display_id
    ? `order #${request.order_display_id}`
    : `order ${request.order_id}`

const requestLabel = (request: ReturnRequestCreatedEvent): string =>
  request.type === "exchange" ? "exchange" : "return"

const formatItemLine = (item: ReturnRequestCreatedEvent["items"][number]) =>
  item.variant_title
    ? `${item.quantity} x ${item.title} (${item.variant_title})`
    : `${item.quantity} x ${item.title}`

export type BuildReturnNotificationOptions = {
  adminUrl?: URL | null
}

export type ReturnNotificationEmail = {
  subject: string
  text: string
  html: string
}

export const buildReturnRequestNotification = (
  request: ReturnRequestCreatedEvent,
  options: BuildReturnNotificationOptions = {}
): ReturnNotificationEmail => {
  const label = requestLabel(request)
  const order = orderLabel(request)
  const itemLines = request.items.map(formatItemLine)
  const adminLink = options.adminUrl?.toString()
  const subject = `New ${label} request for ${order}`

  const text = [
    `A customer asked for ${label === "exchange" ? "an exchange" : "a return"}.`,
    "",
    `Order: ${order}`,
    `Customer: ${request.customer_email || "unknown"}`,
    "Items:",
    ...itemLines.map((line) => `- ${line}`),
    `Reason: ${request.reason}`,
    ...(request.note ? [`Note: ${request.note}`] : []),
    "",
    ...(adminLink
      ? [`Review the request: ${adminLink}`]
      : ["Review the request in Admin > Returns."]),
    `Request id: ${request.return_request_id}`,
  ].join("\n")

  const itemRows = request.items
    .map(
      (item) =>
        `<tr><td style="padding:4px 0;color:#4b5563;">${escapeHtml(
          formatItemLine(item)
        )}</td></tr>`
    )
    .join("")
  const html = `<main style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#111827;">
  <h1 style="font-size:20px;margin:0 0 12px;">New ${escapeHtml(label)} request for ${escapeHtml(
    order
  )}</h1>
  <p style="margin:0 0 16px;color:#4b5563;">A customer asked for ${
    label === "exchange" ? "an exchange" : "a return"
  }.</p>
  <table cellpadding="0" cellspacing="0" border="0" style="border:1px solid #f3f4f6;border-radius:10px;padding:16px;width:100%;">
    <tr><td style="padding:4px 0;color:#9ca3af;">Order</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
      order
    )}</td></tr>
    <tr><td style="padding:4px 0;color:#9ca3af;">Customer</td><td align="right" style="padding:4px 0;">${escapeHtml(
      request.customer_email || "unknown"
    )}</td></tr>
    <tr><td colspan="2" style="padding:8px 0 4px;color:#9ca3af;">Items</td></tr>
    ${itemRows}
    <tr><td style="padding:8px 0 4px;color:#9ca3af;">Reason</td></tr>
    <tr><td colspan="2" style="padding:0 0 4px;">${escapeHtml(
      request.reason
    )}</td></tr>
    ${
      request.note
        ? `<tr><td style="padding:8px 0 4px;color:#9ca3af;">Note</td></tr><tr><td colspan="2" style="padding:0 0 4px;">${escapeHtml(
            request.note
          )}</td></tr>`
        : ""
    }
  </table>
  <p style="margin:20px 0 0;">${
    adminLink
      ? `<a href="${escapeHtml(adminLink)}">Review the request in Admin</a>`
      : "Review the request in Admin &gt; Returns."
  }</p>
  <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">Request id: ${escapeHtml(
    request.return_request_id
  )}</p>
</main>`

  return { subject, text, html }
}

export type SendReturnRequestNotificationInput = {
  request: ReturnRequestCreatedEvent
  to: string[]
}

/**
 * Sends the notification. Returns false when SMTP is not configured or the
 * transport fails, so the subscriber can log a warning without failing the
 * customer's request.
 */
export const sendReturnRequestNotification = async ({
  request,
  to,
}: SendReturnRequestNotificationInput): Promise<boolean> => {
  const connectionUrl = buildSmtpUrl()

  if (!connectionUrl || to.length === 0) {
    return false
  }

  const { subject, text, html } = buildReturnRequestNotification(request, {
    adminUrl: buildReturnsAdminUrl(),
  })

  try {
    // Timeouts keep a slow or broken SMTP host from holding the subscriber
    // open for minutes; a failed send is reported as a warning.
    const transport = nodemailer.createTransport({
      url: connectionUrl,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })

    await transport.sendMail({
      from: buildMailerFromAddress(),
      to: to.join(", "),
      subject,
      text,
      html,
    })

    return true
  } catch {
    return false
  }
}
