import type { NotificationTypes } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

const mockSendMail = jest.fn()
const mockCreateTransport = jest.fn((url: string) => ({
  url,
  sendMail: mockSendMail,
}))

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: (url: string) => mockCreateTransport(url),
  },
}))

import { DIGITAL_DOWNLOAD_EMAIL_TEMPLATES } from "../templates"
import DigitalDownloadEmailProviderService from "../service"

const options = {
  smtpUrl: "smtp://127.0.0.1:1025",
  from: "Veomon <no-reply@veomon.local>",
  storefrontBaseUrl: "http://localhost:8000",
  accountLibraryPath: "/account/downloads",
  orderDetailsPathTemplate: "/account/orders/details/{order_id}",
  guestAccessPath: "/digital-access",
}

const recipient = "buyer@example.com"

const notification = (
  overrides: Partial<NotificationTypes.ProviderSendNotificationDTO> = {}
): NotificationTypes.ProviderSendNotificationDTO => ({
  to: recipient,
  channel: "email",
  template: "digital-downloads-delivery",
  data: {
    order_id: "order_01ABC",
    entitlement: { product: { title: "Studio Preset Pack" } },
  },
  ...overrides,
})

const subjectFor = (template: string): string => {
  const subjects: Record<string, string> = {
    "digital-downloads-delivery": "Your digital purchase is ready",
    "digital-downloads-reissued": "Your digital access has been restored",
    "digital-downloads-revoked": "Your digital access changed",
    "digital-downloads-expired": "Your digital access expired",
  }

  return subjects[template]
}

describe("digital download email provider", () => {
  let warn: jest.Mock
  let provider: DigitalDownloadEmailProviderService

  beforeEach(() => {
    mockSendMail.mockReset()
    mockSendMail.mockResolvedValue({ messageId: "msg_1" })
    mockCreateTransport.mockClear()
    warn = jest.fn()
    provider = new DigitalDownloadEmailProviderService(
      { resolve: () => ({ warn }) },
      options
    )
  })

  it("builds one transport from the configured smtp url", () => {
    expect(mockCreateTransport).toHaveBeenCalledWith(options.smtpUrl)
  })

  it.each(DIGITAL_DOWNLOAD_EMAIL_TEMPLATES)(
    "sends the %s template",
    async (template) => {
      const result = await provider.send(notification({ template }))

      expect(mockSendMail).toHaveBeenCalledTimes(1)
      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: recipient,
          subject: subjectFor(template),
        })
      )
      expect(result.id).toBe("msg_1")
      expect(warn).not.toHaveBeenCalled()
    }
  )

  // Medusa routes every email-channel notification to a single provider, so
  // enabling another feature (for example core order notifications) sends its
  // template here. It must be skipped, not thrown, and the skip must be
  // visible in the logs and in the notification's external id.
  it.each([
    "order-created-template",
    "customer-password-reset",
    "invite-created",
    "digital-downloads-delivery-extra",
  ])("skips the unregistered %s template without sending", async (template) => {
    const result = await provider.send(notification({ template }))

    expect(mockSendMail).not.toHaveBeenCalled()
    expect(result.id).toBe(`skipped:${template}`)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain(`"${template}"`)
  })

  it("labels an empty template as unknown instead of sending", async () => {
    const result = await provider.send(notification({ template: "" }))

    expect(mockSendMail).not.toHaveBeenCalled()
    expect(result.id).toBe("skipped:unknown")
    expect(warn.mock.calls[0][0]).toContain('"unknown"')
  })

  it("keeps the recipient and capability out of the skip warning", async () => {
    await provider.send(
      notification({
        template: "order-created-template",
        data: { guest_access_token: "guest-token-0123456789abcdef" },
      })
    )

    const message = warn.mock.calls[0][0] as string
    expect(message).not.toContain(recipient)
    expect(message).not.toContain("guest-token")
  })

  it("still rejects the non-email channels it is not configured for", async () => {
    await expect(
      provider.send(notification({ channel: "sms" }))
    ).rejects.toBeInstanceOf(MedusaError)
    expect(mockSendMail).not.toHaveBeenCalled()
  })

  it("reports a stable transport error without leaking smtp details", async () => {
    mockSendMail.mockRejectedValue(
      new Error("535 auth failed for smtp://user:secret@mail.example.com")
    )

    await expect(provider.send(notification())).rejects.toThrow(
      "Digital download email transport failed"
    )
    await expect(provider.send(notification())).rejects.not.toThrow("535")
  })

  it("rejects options without a sender at construction", () => {
    expect(
      () =>
        new DigitalDownloadEmailProviderService(
          { resolve: () => ({ warn }) },
          { ...options, from: "" }
        )
    ).toThrow(MedusaError)
  })
})
