import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

import {
  GUEST_RESEND_MESSAGE,
  createGuestResendLimiter,
  normalizeGuestEmail,
  resendGuestAccessLinks,
  type GuestResendEventBus,
  type GuestResendService,
} from "./resend"

export const dynamic = "force-dynamic"

// One limiter per process. The token secret keeps the bucket keys as keyed
// digests, so neither addresses nor client addresses are stored in memory.
const limiter = createGuestResendLimiter()

// Express only reports the socket address unless a trusted proxy is configured
// in front of Medusa; client-supplied forwarding headers are deliberately not
// used, because they would let a scanner mint a new bucket per request.
function requestAddress(req: MedusaRequest): string {
  const ip = (req as { ip?: unknown }).ip
  return typeof ip === "string" && ip ? ip : "unknown"
}

/**
 * Self-service "email me a new access link" for guest digital purchases.
 *
 * Enumeration safety: a well-formed request always gets the same 202 body,
 * whether the address matched zero, one or many entitlements, whether guest
 * access is disabled, and whether it was throttled. The email is normalised
 * before lookup and never logged or echoed.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store")

  const body = (req.body ?? {}) as { email?: unknown }
  const email = normalizeGuestEmail(body.email)

  if (!email) {
    res.status(400).json({ message: "Enter a valid email address." })
    return
  }

  const now = Date.now()
  const emailAllowed = limiter.take("email", email, now)
  const addressAllowed = limiter.take("address", requestAddress(req), now)

  if (emailAllowed && addressAllowed) {
    try {
      const service = req.scope.resolve<GuestResendService>("digitalDownloads")
      const eventBus = req.scope.resolve<GuestResendEventBus>(
        Modules.EVENT_BUS
      )
      const logger = req.scope.resolve<{ warn(message: string): void }>(
        ContainerRegistrationKeys.LOGGER
      )

      await resendGuestAccessLinks({ service, eventBus, email, logger })
    } catch {
      // A database or provider failure must stay invisible, otherwise the
      // response would differ from the no-match case.
      req.scope
        .resolve<{ warn(message: string): void }>(ContainerRegistrationKeys.LOGGER)
        .warn("Guest access resend failed; the request was acknowledged anyway")
    }
  }

  res.status(202).json({ message: GUEST_RESEND_MESSAGE })
}
