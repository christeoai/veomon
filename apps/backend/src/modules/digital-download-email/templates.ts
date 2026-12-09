import { MedusaError } from "@medusajs/framework/utils"

export type DigitalDownloadEmailOptions = {
  storefrontBaseUrl: string
  accountLibraryPath?: string
  orderDetailsPathTemplate?: string
  guestAccessPath?: string
}

export type RenderedDigitalDownloadEmail = {
  subject: string
  text: string
  html: string
}

/**
 * Every template id the digital downloads plugin queues through the
 * Notification Module. Its delivery workflow and entitlement service emit
 * exactly these four, so this list is also the provider's routing contract:
 * anything else is handled by the skip path in the service, never by an
 * exception. Keep it in sync when the plugin adds a template.
 */
export const DIGITAL_DOWNLOAD_EMAIL_TEMPLATES = [
  "digital-downloads-delivery",
  "digital-downloads-revoked",
  "digital-downloads-reissued",
  "digital-downloads-expired",
] as const

export type DigitalDownloadEmailTemplate =
  (typeof DIGITAL_DOWNLOAD_EMAIL_TEMPLATES)[number]

const TEMPLATE_IDS = new Set<string>(DIGITAL_DOWNLOAD_EMAIL_TEMPLATES)

/**
 * Whether this provider has a renderer for the template. Medusa routes every
 * email-channel notification to a single provider, so an unregistered template
 * (for example Medusa's `order-created-template` when core notifications are
 * enabled) reaches this provider and must be recognised as out of scope there
 * rather than discovered when rendering throws.
 */
export function isDigitalDownloadEmailTemplate(
  template: string
): template is DigitalDownloadEmailTemplate {
  return TEMPLATE_IDS.has(template)
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function safeText(value: unknown, fallback: string, max = 300): string {
  if (typeof value !== "string") return fallback
  const normalized = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim()
  return normalized ? normalized.slice(0, max) : fallback
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

// The upstream example requires HTTPS everywhere. Local development serves the
// storefront over plain HTTP on loopback, so that one case is allowed while any
// other non-HTTPS origin is still rejected at startup.
function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1"
  )
}

function storefrontUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl)
  const allowedProtocol =
    base.protocol === "https:" ||
    (base.protocol === "http:" && isLoopbackHost(base.hostname))
  if (!allowedProtocol) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "storefrontBaseUrl must use HTTPS"
    )
  }
  if (base.username || base.password) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "storefrontBaseUrl must not contain credentials"
    )
  }
  const target = new URL(path, base)
  if (target.username || target.password) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Digital download email paths must not contain credentials"
    )
  }
  if (target.origin !== base.origin) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Digital download email paths must remain on the storefront origin"
    )
  }
  return target
}

function orderDetailsPathTemplate(
  options: DigitalDownloadEmailOptions
): string {
  const template =
    options.orderDetailsPathTemplate ?? "/account/orders/details/{order_id}"
  if (template.split("{order_id}").length !== 2) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "orderDetailsPathTemplate must contain exactly one {order_id} placeholder"
    )
  }
  return template
}

/**
 * Validate URL configuration at application startup, before a queued email
 * reaches the provider.
 */
export function validateDigitalDownloadEmailOptions(
  options: DigitalDownloadEmailOptions
): void {
  storefrontUrl(
    options.storefrontBaseUrl,
    options.accountLibraryPath ?? "/account/downloads"
  )
  storefrontUrl(
    options.storefrontBaseUrl,
    options.guestAccessPath ?? "/digital-access"
  )
  storefrontUrl(
    options.storefrontBaseUrl,
    orderDetailsPathTemplate(options).replace("{order_id}", "order_self_check")
  )
}

function entitlementTitle(data: Record<string, unknown>): string {
  const entitlement = record(data.entitlement)
  const product = record(entitlement.product)
  const lineItem = record(entitlement.line_item)
  const digitalProduct = record(entitlement.digital_product)
  return safeText(
    product.title ?? lineItem.title ?? digitalProduct.name,
    "your digital purchase"
  )
}

function safeOrderId(data: Record<string, unknown>): string | undefined {
  const entitlement = record(data.entitlement)
  const value = data.order_id ?? entitlement.order_id
  if (typeof value !== "string") return undefined
  const normalized = value.trim()
  if (
    !normalized ||
    normalized.length > 255 ||
    /[\u0000-\u001f\u007f]/.test(normalized)
  ) {
    return undefined
  }
  return normalized
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  )
}

function destination(
  data: Record<string, unknown>,
  options: DigitalDownloadEmailOptions
): URL {
  const token =
    typeof data.guest_access_token === "string"
      ? data.guest_access_token
      : record(data.guest_access).token
  if (typeof token === "string" && token.length >= 16) {
    const target = storefrontUrl(
      options.storefrontBaseUrl,
      options.guestAccessPath ?? "/digital-access"
    )
    target.hash = new URLSearchParams({ token }).toString()
    return target
  }

  const orderId = safeOrderId(data)
  if (orderId) {
    const path = orderDetailsPathTemplate(options).replace(
      "{order_id}",
      encodePathSegment(orderId)
    )
    return storefrontUrl(options.storefrontBaseUrl, path)
  }

  return storefrontUrl(
    options.storefrontBaseUrl,
    options.accountLibraryPath ?? "/account/downloads"
  )
}

function emailDocument(input: {
  heading: string
  message: string
  action?: { label: string; url: URL }
}): Pick<RenderedDigitalDownloadEmail, "text" | "html"> {
  const actionText = input.action
    ? `\n\n${input.action.label}: ${input.action.url.toString()}`
    : ""
  const actionHtml = input.action
    ? `<p><a href="${escapeHtml(input.action.url.toString())}">${escapeHtml(
        input.action.label
      )}</a></p>`
    : ""
  return {
    text: `${input.heading}\n\n${input.message}${actionText}`,
    html: `<main><h1>${escapeHtml(input.heading)}</h1><p>${escapeHtml(
      input.message
    )}</p>${actionHtml}</main>`,
  }
}

export function renderDigitalDownloadEmail(
  template: string,
  rawData: Record<string, unknown>,
  options: DigitalDownloadEmailOptions
): RenderedDigitalDownloadEmail {
  validateDigitalDownloadEmailOptions(options)
  if (!TEMPLATE_IDS.has(template)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unsupported digital download email template: ${template}`
    )
  }

  const title = entitlementTitle(rawData)
  const reason = safeText(rawData.reason, "the order status changed", 500)
  if (template === "digital-downloads-delivery") {
    const content = emailDocument({
      heading: "Your digital purchase is ready",
      message: `${title} is now available. Open your secure digital library to download files or reveal an assigned license.`,
      action: {
        label: "Open digital library",
        url: destination(rawData, options),
      },
    })
    return { subject: "Your digital purchase is ready", ...content }
  }

  if (template === "digital-downloads-reissued") {
    const content = emailDocument({
      heading: "Your digital access has been restored",
      message: `Access to ${title} has been reissued.`,
      action: {
        label: "Open digital library",
        url: destination(rawData, options),
      },
    })
    return { subject: "Your digital access has been restored", ...content }
  }

  if (template === "digital-downloads-revoked") {
    const content = emailDocument({
      heading: "Your digital access changed",
      message: `Access to ${title} was revoked because ${reason}. Contact the store if you believe this is incorrect.`,
    })
    return { subject: "Your digital access changed", ...content }
  }

  const content = emailDocument({
    heading: "Your digital access expired",
    message: `The access period for ${title} has ended. Contact the store if you need help.`,
  })
  return { subject: "Your digital access expired", ...content }
}
