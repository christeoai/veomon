import {
  PASSWORD_RESET_RULES,
  createPasswordResetLimiter,
  normalizePasswordResetEmail,
} from "../password-reset-rate-limit"

const EMAIL = "buyer@example.com"
const START = Date.parse("2026-12-13T12:00:00.000Z")

describe("password reset rate limiter", () => {
  it("keeps the documented windows", () => {
    expect(PASSWORD_RESET_RULES.email).toEqual([
      { limit: 3, windowMs: 15 * 60_000 },
      { limit: 6, windowMs: 12 * 60 * 60_000 },
    ])
    expect(PASSWORD_RESET_RULES.address).toEqual([
      { limit: 10, windowMs: 15 * 60_000 },
      { limit: 30, windowMs: 12 * 60 * 60_000 },
    ])
  })

  describe("email normalisation", () => {
    it.each([
      ["  Buyer@Example.COM ", EMAIL],
      ["buyer+tag@sub.example.co.uk", "buyer+tag@sub.example.co.uk"],
    ])("normalises %p", (input, expected) => {
      expect(normalizePasswordResetEmail(input)).toBe(expected)
    })

    it.each([
      undefined,
      null,
      42,
      "",
      "   ",
      "not-an-email",
      "a@b",
      `${"a".repeat(320)}@example.com`,
      "buyer@example.com\r\nBcc: victim@example.com",
    ])("rejects %p", (input) => {
      expect(normalizePasswordResetEmail(input)).toBeNull()
    })
  })

  describe("throttle", () => {
    it("limits an inbox and recovers when the short window ends", () => {
      const limiter = createPasswordResetLimiter("test-secret")

      expect(limiter.take("email", EMAIL, START)).toBe(true)
      expect(limiter.take("email", EMAIL, START + 1_000)).toBe(true)
      expect(limiter.take("email", EMAIL, START + 2_000)).toBe(true)
      expect(limiter.take("email", EMAIL, START + 3_000)).toBe(false)

      // A different inbox has its own bucket.
      expect(limiter.take("email", "other@example.com", START + 3_000)).toBe(
        true
      )

      // The 15 minute window has elapsed, so the inbox is spendable again.
      expect(limiter.take("email", EMAIL, START + 15 * 60_000)).toBe(true)
    })

    it("counts the email bucket and the address bucket separately", () => {
      const limiter = createPasswordResetLimiter("test-secret")
      const address = "203.0.113.7"

      for (let attempt = 0; attempt < 10; attempt += 1) {
        expect(limiter.take("address", address, START + attempt)).toBe(true)
      }
      expect(limiter.take("address", address, START + 10)).toBe(false)

      // The same value under the email kind is a different bucket.
      expect(limiter.take("email", address, START + 10)).toBe(true)

      // Another client is unaffected.
      expect(limiter.take("address", "203.0.113.8", START)).toBe(true)
    })
  })
})
