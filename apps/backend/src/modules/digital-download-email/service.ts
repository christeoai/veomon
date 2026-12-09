import type { Logger, NotificationTypes } from "@medusajs/framework/types"
import {
  AbstractNotificationProviderService,
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import nodemailer, { type Transporter } from "nodemailer"

import {
  isDigitalDownloadEmailTemplate,
  renderDigitalDownloadEmail,
  type DigitalDownloadEmailOptions,
  validateDigitalDownloadEmailOptions,
} from "./templates"

// Notification templates are developer-supplied, but they reach a log line and
// the notification's external_id, so they are still normalised first.
function describeTemplate(template: unknown): string {
  if (typeof template !== "string") return "unknown"
  const normalized = template.replace(/[\u0000-\u001f\u007f]/g, " ").trim()
  return normalized ? normalized.slice(0, 120) : "unknown"
}

// Medusa constructs notification providers with an awilix cradle, not the
// container itself, so the logger must be read as a cradle property. Touching
// `cradle.resolve` would make awilix try to resolve a registration named
// "resolve" and throw while the provider is being constructed. Plain
// containers with a `resolve` method are still supported for callers and tests
// that construct the provider directly.
function resolveLogger(container: unknown): Pick<Logger, "warn"> {
  try {
    const logger = (container as Record<string, unknown> | null | undefined)?.[
      ContainerRegistrationKeys.LOGGER
    ] as Logger | undefined
    if (logger && typeof logger.warn === "function") return logger
  } catch {
    // A cradle without a logger still gets the console fallback.
  }

  try {
    const resolve = (container as { resolve?: unknown } | null | undefined)
      ?.resolve
    if (typeof resolve === "function") {
      const logger = (resolve as (key: string) => unknown).call(
        container,
        ContainerRegistrationKeys.LOGGER
      ) as Logger | undefined
      if (logger && typeof logger.warn === "function") return logger
    }
  } catch {
    // The resolve fallback is best-effort; console is always available.
  }

  return console
}

type Options = DigitalDownloadEmailOptions & {
  channels?: string[]
  smtpUrl: string
  from: string
  replyTo?: string
}

/**
 * SMTP provider for the digital downloads plugin's four notification templates.
 * Delivery, revocation, reissue and expiry emails are queued by the plugin's
 * durable outbox and submitted through Medusa's Notification Module; this
 * provider owns rendering and transport only. The guest magic link is built
 * from the capability in the notification data and lives only in the URL
 * fragment, so nothing here may log the notification, the rendered message or
 * the transport result.
 *
 * Medusa picks one provider per channel, so this provider also receives every
 * other email template as soon as another feature queues one. Rendering those
 * would either fail the notification or send unrelated content, so they are
 * skipped with a warning and a `skipped:` external id instead: no exception
 * reaches the caller, and the notification row shows it was not delivered here.
 */
export default class DigitalDownloadEmailProviderService extends AbstractNotificationProviderService {
  static identifier = "digital-download-email"

  protected readonly options_: Options
  protected readonly transporter_: Transporter
  protected readonly logger_: Pick<Logger, "warn">

  static validateOptions(options: Record<string, unknown>): void {
    for (const field of ["smtpUrl", "from", "storefrontBaseUrl"] as const) {
      if (typeof options[field] !== "string" || !options[field].trim()) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Digital download email provider option ${field} is required`
        )
      }
    }
    try {
      validateDigitalDownloadEmailOptions(
        options as DigitalDownloadEmailOptions
      )
    } catch {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Digital download email storefront URLs must be valid, credential-free, and same-origin (HTTPS, or HTTP on loopback for local development); orderDetailsPathTemplate must contain exactly one {order_id} placeholder"
      )
    }
  }

  constructor(container: unknown, options: Options) {
    super()
    DigitalDownloadEmailProviderService.validateOptions(options)
    this.options_ = options
    this.transporter_ = nodemailer.createTransport(options.smtpUrl)
    this.logger_ = resolveLogger(container)
  }

  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    if (notification.channel !== "email") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Digital download email provider only supports the email channel"
      )
    }

    if (!isDigitalDownloadEmailTemplate(notification.template)) {
      const template = describeTemplate(notification.template)
      this.logger_.warn(
        `Digital download email provider skipped notification template "${template}": no renderer is registered for it, so the email was not sent. Register a renderer for that template or route it to a dedicated email provider.`
      )
      return { id: `skipped:${template}` }
    }

    const content = renderDigitalDownloadEmail(
      notification.template,
      notification.data ?? {},
      this.options_
    )

    try {
      const result = await this.transporter_.sendMail({
        from: notification.from?.trim() || this.options_.from,
        to: notification.to,
        replyTo: this.options_.replyTo,
        subject: content.subject,
        text: content.text,
        html: content.html,
      })
      return { id: result.messageId }
    } catch {
      // Transport errors can contain credentials, recipients, or rendered
      // capability URLs. Return a stable safe error and inspect sanitized SMTP
      // provider telemetry outside the application process.
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Digital download email transport failed"
      )
    }
  }
}
