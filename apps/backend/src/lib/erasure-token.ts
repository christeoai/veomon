import { createHash, randomBytes } from "node:crypto"

/**
 * One-time token for the account deletion confirmation email.
 *
 * The link is the only place the token appears. The database stores its SHA-256
 * hash, so a leaked row cannot be turned back into a working link. The token is
 * long enough (256 bits) that guessing is not a practical attack, and it is
 * single use because the stored request changes status once the workflow runs.
 */

export const ERASURE_TOKEN_TTL_MINUTES = 30

export const createErasureToken = (): string =>
  randomBytes(32).toString("base64url")

export const hashErasureToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex")

export const erasureTokenExpiresAt = (
  now: number = Date.now(),
  ttlMinutes: number = ERASURE_TOKEN_TTL_MINUTES
): Date => new Date(now + ttlMinutes * 60_000)

export const isErasureTokenExpired = (
  expiresAt: Date | string,
  now: number = Date.now()
): boolean => {
  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt)

  return Number.isNaN(expiry.getTime()) || expiry.getTime() <= now
}
