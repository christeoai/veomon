import {
  createErasureToken,
  ERASURE_TOKEN_TTL_MINUTES,
  erasureTokenExpiresAt,
  hashErasureToken,
  isErasureTokenExpired,
} from "../erasure-token"

describe("account erasure token", () => {
  it("creates a token that is long and URL safe", () => {
    const token = createErasureToken()

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(token.length).toBeGreaterThanOrEqual(43)
    expect(createErasureToken()).not.toBe(token)
  })

  it("hashes the token to a stable sha256 hex value", () => {
    const token = "example-token"
    const hash = hashErasureToken(token)

    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(hashErasureToken(token)).toBe(hash)
    expect(hashErasureToken("other-token")).not.toBe(hash)
  })

  it("expires after the configured lifetime", () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0)
    const expiresAt = erasureTokenExpiresAt(now)

    expect(expiresAt.getTime()).toBe(
      now + ERASURE_TOKEN_TTL_MINUTES * 60_000
    )
    expect(isErasureTokenExpired(expiresAt, now)).toBe(false)
    expect(
      isErasureTokenExpired(expiresAt, expiresAt.getTime() + 1)
    ).toBe(true)
  })

  it("treats a malformed expiry as expired", () => {
    expect(isErasureTokenExpired("not-a-date")).toBe(true)
  })
})
