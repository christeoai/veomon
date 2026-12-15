import { createHmac, randomBytes } from "node:crypto"

/**
 * Throttle for customer password reset requests.
 *
 * The core route `POST /auth/customer/emailpass/reset-password` always answers
 * 201, so this limiter is the only thing that stops someone from repeatedly
 * mailing reset links to an address they do not own. Both buckets are spent on
 * every attempt, whether the address is registered or not, so probing costs the
 * same as a real request.
 *
 * Fixed-window and process-local: same design as the guest download resend
 * limiter (src/api/store/digital-downloads/guest/resend/resend.ts), which keeps
 * that verified path untouched. A cluster needs a shared store later. Nothing
 * here logs the address or the key.
 */

type LimitRule = { limit: number; windowMs: number }

export type PasswordResetLimitKind = "email" | "address"

// Order matters: the list is evaluated as written and every rule is counted.
export const PASSWORD_RESET_RULES: Record<
  PasswordResetLimitKind,
  readonly LimitRule[]
> = {
  email: [
    { limit: 3, windowMs: 15 * 60_000 },
    { limit: 6, windowMs: 12 * 60 * 60_000 },
  ],
  address: [
    { limit: 10, windowMs: 15 * 60_000 },
    { limit: 30, windowMs: 12 * 60 * 60_000 },
  ],
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Lowercases and validates the identifier before it becomes a bucket key, so
 * `Buyer@Example.com` and `buyer@example.com` share one bucket.
 */
export function normalizePasswordResetEmail(value: unknown): string | null {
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

export type PasswordResetLimiter = {
  take(kind: PasswordResetLimitKind, value: string, now: number): boolean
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

export function createPasswordResetLimiter(
  secret: string = process.env.PASSWORD_RESET_RATE_LIMIT_SECRET ||
    randomBytes(32).toString("hex")
): PasswordResetLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>()
  const fingerprint = (kind: PasswordResetLimitKind, value: string) =>
    createHmac("sha256", secret)
      .update(`${kind}\0${value}`)
      .digest("base64url")

  return {
    take(kind, value, now) {
      const rules = PASSWORD_RESET_RULES[kind]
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

      // Only an allowed request is counted. Once a window is exhausted, retries
      // cannot push its reset further out, so the customer gets a new chance as
      // soon as the window ends.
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
