import { createHmac, randomBytes, randomUUID } from "node:crypto"

// Returned for every well-formed request, whether the address had guest
// purchases, had none, or was throttled. A different status, body or count
// would turn this endpoint into an order-existence oracle.
export const GUEST_RESEND_MESSAGE =
  "If that email address has guest downloads, we sent a new access link. Check your inbox and spam folder."

// The plugin owns the delivery pipeline (token minting, capability redaction,
// retries and revocation), so a resend is queued as a new outbox row with the
// same template it uses when access is restored. It is never sent directly
// through the Notification Module here.
export const GUEST_RESEND_TEMPLATE = "digital-downloads-reissued"
const NOTIFICATION_REQUESTED_EVENT = "digital_downloads.notification.requested"

// One guest purchase can own several entitlements (one per line item) and each
// guest capability only unlocks its own entitlement, so the original purchase
// emails are one per entitlement too. Cap a single request so a lucky guess
// cannot mail-bomb the owner.
export const GUEST_RESEND_MAX_LINKS = 5
const ENTITLEMENT_LOOKUP_LIMIT = 20

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeGuestEmail(value: unknown): string | null {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  if (
    !email ||
    email.length > 320 ||
    /[\r\n]/.test(email) ||
    !EMAIL_PATTERN.test(email)
  ) {
    return null
  }
  return email
}

type LimitRule = { limit: number; windowMs: number }

export type GuestResendLimitKind = "email" | "address"

// The email bucket limits how often one inbox can be targeted (mail-bomb and
// cost control). The address bucket limits one client (scanning). Both are
// spent on every attempt, matched or not, so probing has the same cost as a
// real resend.
export const GUEST_RESEND_RULES: Record<
  GuestResendLimitKind,
  readonly LimitRule[]
> = {
  email: [
    { limit: 2, windowMs: 15 * 60_000 },
    { limit: 4, windowMs: 24 * 60 * 60_000 },
  ],
  address: [
    { limit: 5, windowMs: 15 * 60_000 },
    { limit: 15, windowMs: 24 * 60 * 60_000 },
  ],
}

export type GuestResendLimiter = {
  take(kind: GuestResendLimitKind, value: string, now: number): boolean
}

const MAX_BUCKETS = 10_000

function pruneBuckets(
  buckets: Map<string, { count: number; resetAt: number }>,
  now: number
): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

/**
 * Process-local fixed-window throttle. It matches the plugin's own fallback
 * limiter: good enough for a single instance, and a distributed limiter can
 * replace it behind the same interface for a cluster.
 */
export function createGuestResendLimiter(
  secret: string = process.env.DIGITAL_DOWNLOADS_TOKEN_SECRET ||
    randomBytes(32).toString("hex")
): GuestResendLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>()
  const fingerprint = (kind: GuestResendLimitKind, value: string) =>
    createHmac("sha256", secret)
      .update(`${kind}\0${value}`)
      .digest("base64url")

  return {
    take(kind, value, now) {
      const rules = GUEST_RESEND_RULES[kind]
      const hash = fingerprint(kind, value)
      const entries = rules.map((rule, index) => {
        const stored = buckets.get(`${hash}:${index}`)
        return stored && stored.resetAt > now
          ? stored
          : { count: 0, resetAt: now + rule.windowMs }
      })

      const allowed = entries.every(
        (entry, index) => entry.count < rules[index].limit
      )

      if (allowed) {
        entries.forEach((entry, index) => {
          buckets.set(`${hash}:${index}`, {
            count: entry.count + 1,
            resetAt: entry.resetAt,
          })
        })
      }

      if (buckets.size > MAX_BUCKETS) pruneBuckets(buckets, now)

      return allowed
    },
  }
}

export type GuestResendEntitlement = {
  id: string
  order_id?: string | null
  customer_id?: string | null
  status?: string | null
  available_at?: string | Date | null
  expires_at?: string | Date | null
  guest_access_epoch?: number | null
}

export type GuestResendService = {
  getSettings(): Promise<{ allow_guest_access?: boolean | null }>
  listDigitalEntitlements(
    filters: Record<string, unknown>,
    config: { take: number; order: Record<string, "ASC" | "DESC"> }
  ): Promise<GuestResendEntitlement[]>
  recipientHash(recipient: string): Promise<string>
  createNotificationDeliveries(
    data: Record<string, unknown>
  ): Promise<{ id: string }>
}

export type GuestResendEventBus = {
  emit(input: {
    name: string
    data: Record<string, unknown>
  }): Promise<unknown> | unknown
}

export type GuestResendLogger = { warn(message: string): void }

function dateOrNull(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

// Mirrors the plugin's entitlement usability rule and keeps account-owned
// purchases out of the guest path: those already have an account library and
// must not be handed a guest capability.
function isUsableGuestEntitlement(
  entitlement: GuestResendEntitlement,
  now: Date
): boolean {
  if (
    entitlement.status !== "active" ||
    entitlement.customer_id ||
    typeof entitlement.id !== "string" ||
    !entitlement.id
  ) {
    return false
  }

  const availableAt = dateOrNull(entitlement.available_at)
  if (availableAt && availableAt > now) return false

  const expiresAt = dateOrNull(entitlement.expires_at)
  if (expiresAt && expiresAt <= now) return false

  return true
}

/**
 * Queues a fresh guest access email for every usable guest entitlement on the
 * address. Returns how many notifications were queued; the caller must not
 * expose that number.
 */
export async function resendGuestAccessLinks(input: {
  service: GuestResendService
  eventBus: GuestResendEventBus
  email: string
  now?: Date
  logger?: GuestResendLogger
}): Promise<number> {
  const { service, eventBus, email } = input
  const now = input.now ?? new Date()

  const settings = await service.getSettings()
  if (settings.allow_guest_access !== true) return 0

  const entitlements = await service.listDigitalEntitlements(
    { customer_email: email, status: "active" },
    { take: ENTITLEMENT_LOOKUP_LIMIT, order: { created_at: "DESC" } }
  )

  const usable = entitlements
    .filter((entitlement) => isUsableGuestEntitlement(entitlement, now))
    .slice(0, GUEST_RESEND_MAX_LINKS)

  if (!usable.length) return 0

  const recipientHash = await service.recipientHash(email)
  let queued = 0

  for (const entitlement of usable) {
    const epoch = Number(entitlement.guest_access_epoch ?? 0)
    if (!Number.isSafeInteger(epoch) || epoch < 0 || epoch > 2_147_483_647) {
      input.logger?.warn(
        "Guest access resend skipped an entitlement with an invalid guest access epoch"
      )
      continue
    }

    try {
      const delivery = await service.createNotificationDeliveries({
        entitlement_id: entitlement.id,
        idempotency_key: `${entitlement.id}:resend:${randomUUID()}`,
        channel: "email",
        template: GUEST_RESEND_TEMPLATE,
        recipient_hash: recipientHash,
        state: "pending",
        attempt_count: 0,
        max_attempts: 8,
        payload: {
          entitlement_id: entitlement.id,
          order_id: entitlement.order_id ?? null,
          notification_type: "reissued",
          reason: "guest requested a new access link",
          guest_access: true,
          guest_access_epoch: epoch,
        },
        metadata: {},
      })

      // The retry job picks up pending rows within minutes even if this emit
      // fails, so a delivery is never stranded by an event-bus hiccup.
      await eventBus.emit({
        name: NOTIFICATION_REQUESTED_EVENT,
        data: { delivery_id: delivery.id },
      })
      queued += 1
    } catch {
      // One broken row must not stop the other entitlements. Log a fixed
      // message only: never the address, capability or notification payload.
      input.logger?.warn(
        "Guest access resend could not queue one notification; it can be retried later"
      )
    }
  }

  return queued
}
