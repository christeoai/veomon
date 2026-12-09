import {
  GUEST_RESEND_MAX_LINKS,
  GUEST_RESEND_TEMPLATE,
  createGuestResendLimiter,
  normalizeGuestEmail,
  resendGuestAccessLinks,
  type GuestResendEntitlement,
  type GuestResendEventBus,
  type GuestResendService,
} from "../resend"

const EMAIL = "buyer@example.com"
const NOW = new Date("2026-12-07T12:00:00.000Z")

const entitlement = (
  overrides: Partial<GuestResendEntitlement> = {}
): GuestResendEntitlement => ({
  id: "dent_01",
  order_id: "order_01",
  customer_id: null,
  status: "active",
  available_at: null,
  expires_at: null,
  guest_access_epoch: 0,
  ...overrides,
})

function createService(
  entitlements: GuestResendEntitlement[],
  settings: { allow_guest_access?: boolean | null } = {
    allow_guest_access: true,
  }
) {
  let sequence = 0
  const service = {
    getSettings: jest.fn().mockResolvedValue(settings),
    listDigitalEntitlements: jest.fn().mockResolvedValue(entitlements),
    recipientHash: jest.fn().mockResolvedValue("recipient-hash"),
    createNotificationDeliveries: jest
      .fn()
      .mockImplementation(async () => ({ id: `dnotif_${(sequence += 1)}` })),
  }

  return service as unknown as GuestResendService & {
    getSettings: jest.Mock
    listDigitalEntitlements: jest.Mock
    recipientHash: jest.Mock
    createNotificationDeliveries: jest.Mock
  }
}

function createEventBus() {
  return {
    emit: jest.fn().mockResolvedValue(undefined),
  } as GuestResendEventBus & { emit: jest.Mock }
}

describe("guest access resend", () => {
  it.each([
    ["  Buyer@Example.COM ", EMAIL],
    ["buyer+tag@sub.example.co.uk", "buyer+tag@sub.example.co.uk"],
  ])("normalises %p", (input, expected) => {
    expect(normalizeGuestEmail(input)).toBe(expected)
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
    expect(normalizeGuestEmail(input)).toBeNull()
  })

  describe("throttle", () => {
    it("limits and then resets an address across both windows", () => {
      const limiter = createGuestResendLimiter("test-secret")
      const start = Date.parse("2026-12-07T12:00:00.000Z")

      expect(limiter.take("email", EMAIL, start)).toBe(true)
      expect(limiter.take("email", EMAIL, start + 1_000)).toBe(true)
      expect(limiter.take("email", EMAIL, start + 2_000)).toBe(false)

      // A different inbox has its own bucket.
      expect(limiter.take("email", "other@example.com", start + 2_000)).toBe(
        true
      )

      // The short window has elapsed, so the bucket is spendable again.
      expect(limiter.take("email", EMAIL, start + 15 * 60_000)).toBe(true)
    })

    it("keeps separate buckets per kind and hashes the key", () => {
      const limiter = createGuestResendLimiter("test-secret")
      const start = Date.parse("2026-12-07T12:00:00.000Z")

      let allowed = 0
      for (let attempt = 0; attempt < 6; attempt += 1) {
        if (limiter.take("address", "203.0.113.7", start + attempt)) {
          allowed += 1
        }
      }
      expect(allowed).toBe(5)
      expect(limiter.take("email", "203.0.113.7", start)).toBe(true)
    })
  })

  describe("resendGuestAccessLinks", () => {
    it("queues one outbox row per usable guest entitlement", async () => {
      const service = createService([entitlement()])
      const eventBus = createEventBus()

      await expect(
        resendGuestAccessLinks({
          service,
          eventBus,
          email: EMAIL,
          now: NOW,
        })
      ).resolves.toBe(1)

      expect(service.listDigitalEntitlements).toHaveBeenCalledWith(
        { customer_email: EMAIL, status: "active" },
        { take: 20, order: { created_at: "DESC" } }
      )
      expect(service.createNotificationDeliveries).toHaveBeenCalledTimes(1)

      const row = service.createNotificationDeliveries.mock.calls[0][0]
      expect(row).toMatchObject({
        entitlement_id: "dent_01",
        channel: "email",
        template: GUEST_RESEND_TEMPLATE,
        recipient_hash: "recipient-hash",
        state: "pending",
        payload: {
          entitlement_id: "dent_01",
          order_id: "order_01",
          notification_type: "reissued",
          guest_access: true,
          guest_access_epoch: 0,
        },
      })
      expect(String(row.idempotency_key)).toMatch(/^dent_01:resend:/)

      // The raw address is never persisted in the outbox row.
      expect(JSON.stringify(row)).not.toContain(EMAIL)

      expect(eventBus.emit).toHaveBeenCalledWith({
        name: "digital_downloads.notification.requested",
        data: { delivery_id: "dnotif_1" },
      })
    })

    it("stays silent for an address with no purchases", async () => {
      const service = createService([])
      const eventBus = createEventBus()

      await expect(
        resendGuestAccessLinks({ service, eventBus, email: EMAIL, now: NOW })
      ).resolves.toBe(0)

      expect(service.createNotificationDeliveries).not.toHaveBeenCalled()
      expect(eventBus.emit).not.toHaveBeenCalled()
    })

    it.each([
      ["an account-owned purchase", { customer_id: "cus_01" }],
      ["a revoked purchase", { status: "revoked" }],
      ["an expired purchase", { expires_at: "2026-12-07T11:59:59.000Z" }],
      ["a not-yet-available purchase", { available_at: "2026-12-08T00:00:00.000Z" }],
    ])("ignores %s", async (_label, overrides) => {
      const service = createService([
        entitlement(overrides as Partial<GuestResendEntitlement>),
      ])

      await expect(
        resendGuestAccessLinks({
          service,
          eventBus: createEventBus(),
          email: EMAIL,
          now: NOW,
        })
      ).resolves.toBe(0)

      expect(service.createNotificationDeliveries).not.toHaveBeenCalled()
    })

    it("does nothing while guest access is disabled", async () => {
      const service = createService([entitlement()], {
        allow_guest_access: false,
      })

      await expect(
        resendGuestAccessLinks({
          service,
          eventBus: createEventBus(),
          email: EMAIL,
          now: NOW,
        })
      ).resolves.toBe(0)

      expect(service.listDigitalEntitlements).not.toHaveBeenCalled()
      expect(service.createNotificationDeliveries).not.toHaveBeenCalled()
    })

    it("caps one request at the maximum number of links", async () => {
      const many = Array.from({ length: GUEST_RESEND_MAX_LINKS + 3 }, (_, i) =>
        entitlement({ id: `dent_${i}` })
      )
      const service = createService(many)

      await expect(
        resendGuestAccessLinks({
          service,
          eventBus: createEventBus(),
          email: EMAIL,
          now: NOW,
        })
      ).resolves.toBe(GUEST_RESEND_MAX_LINKS)

      expect(service.createNotificationDeliveries).toHaveBeenCalledTimes(
        GUEST_RESEND_MAX_LINKS
      )
    })

    it("keeps queueing after one entitlement fails", async () => {
      const service = createService([
        entitlement({ id: "dent_1" }),
        entitlement({ id: "dent_2" }),
      ])
      service.createNotificationDeliveries
        .mockRejectedValueOnce(new Error("unique constraint"))
        .mockResolvedValueOnce({ id: "dnotif_2" })
      const logger = { warn: jest.fn() }

      await expect(
        resendGuestAccessLinks({
          service,
          eventBus: createEventBus(),
          email: EMAIL,
          now: NOW,
          logger,
        })
      ).resolves.toBe(1)

      expect(logger.warn).toHaveBeenCalledTimes(1)
      expect(logger.warn.mock.calls[0][0]).not.toContain(EMAIL)
      expect(logger.warn.mock.calls[0][0]).not.toContain("dent_1")
    })

    it("skips an entitlement with an invalid guest access epoch", async () => {
      const service = createService([
        entitlement({ id: "dent_bad", guest_access_epoch: -1 }),
      ])
      const logger = { warn: jest.fn() }

      await expect(
        resendGuestAccessLinks({
          service,
          eventBus: createEventBus(),
          email: EMAIL,
          now: NOW,
          logger,
        })
      ).resolves.toBe(0)

      expect(service.createNotificationDeliveries).not.toHaveBeenCalled()
      expect(logger.warn).toHaveBeenCalled()
    })
  })
})
