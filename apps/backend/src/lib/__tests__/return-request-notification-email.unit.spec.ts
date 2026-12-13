import {
  buildReturnRequestNotification,
  buildReturnsAdminUrl,
  resolveReturnNotificationRecipients,
} from "../return-request-notification-email"
import type { ReturnRequestCreatedEvent } from "../return-request-events"

const request: ReturnRequestCreatedEvent = {
  return_request_id: "rreq_123",
  order_id: "order_123",
  order_display_id: 42,
  customer_email: "buyer@example.com",
  type: "exchange",
  reason: "Damaged or defective",
  note: 'One hoop broke <script>alert("x")</script>',
  items: [
    { title: "Arc Hoop Earrings", variant_title: "One size", quantity: 1 },
  ],
}

describe("resolveReturnNotificationRecipients", () => {
  it("splits comma and semicolon lists and removes duplicates", () => {
    expect(
      resolveReturnNotificationRecipients({
        RETURN_REQUEST_NOTIFICATION_EMAIL:
          "ops@example.com, owner@example.com;ops@example.com",
      })
    ).toEqual(["ops@example.com", "owner@example.com"])
  })

  it("falls back to the store from address", () => {
    expect(
      resolveReturnNotificationRecipients({
        MAILER_FROM_ADDRESS_1: "store@example.com",
      })
    ).toEqual(["store@example.com"])
  })

  it("returns no recipients when nothing is configured", () => {
    expect(resolveReturnNotificationRecipients({})).toEqual([])
  })
})

describe("buildReturnsAdminUrl", () => {
  it("joins the backend URL with the admin path", () => {
    expect(
      buildReturnsAdminUrl({
        MEDUSA_BACKEND_URL: "https://api.example.com",
        MEDUSA_ADMIN_PATH: "/app",
      })?.toString()
    ).toBe("https://api.example.com/app/return-requests")
  })

  it("uses the default admin path", () => {
    expect(
      buildReturnsAdminUrl({
        MEDUSA_BACKEND_URL: "https://api.example.com",
      })?.toString()
    ).toBe("https://api.example.com/app/return-requests")
  })

  it("allows plain HTTP only on loopback", () => {
    expect(
      buildReturnsAdminUrl({
        MEDUSA_BACKEND_URL: "http://localhost:9000",
      })?.toString()
    ).toBe("http://localhost:9000/app/return-requests")
    expect(
      buildReturnsAdminUrl({
        MEDUSA_BACKEND_URL: "http://api.example.com",
      })
    ).toBeNull()
  })

  it("returns null without a backend URL", () => {
    expect(buildReturnsAdminUrl({})).toBeNull()
  })
})

describe("buildReturnRequestNotification", () => {
  it("names the request type and order", () => {
    const { subject } = buildReturnRequestNotification(request)

    expect(subject).toBe("New exchange request for order #42")
  })

  it("includes items, reason, note and the admin link", () => {
    const { text, html } = buildReturnRequestNotification(request, {
      adminUrl: new URL("https://api.example.com/app/return-requests"),
    })

    expect(text).toContain("1 x Arc Hoop Earrings (One size)")
    expect(text).toContain("Reason: Damaged or defective")
    expect(text).toContain("One hoop broke")
    expect(text).toContain("https://api.example.com/app/return-requests")
    expect(html).toContain("https://api.example.com/app/return-requests")
  })

  it("escapes HTML from customer input", () => {
    const { html } = buildReturnRequestNotification(request)

    expect(html).not.toContain("<script>")
    expect(html).toContain("&lt;script&gt;")
  })

  it("omits the link when the admin URL is unavailable", () => {
    const { text } = buildReturnRequestNotification(request)

    expect(text).toContain("Review the request in Admin > Returns.")
  })
})
