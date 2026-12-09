import { MedusaError } from "@medusajs/framework/utils"

import {
  DIGITAL_DOWNLOAD_EMAIL_TEMPLATES,
  isDigitalDownloadEmailTemplate,
  renderDigitalDownloadEmail,
  validateDigitalDownloadEmailOptions,
  type DigitalDownloadEmailOptions,
} from "../templates"

const options: DigitalDownloadEmailOptions = {
  storefrontBaseUrl: "https://shop.example.com",
  accountLibraryPath: "/account/downloads",
  orderDetailsPathTemplate: "/account/orders/details/{order_id}",
  guestAccessPath: "/digital-access",
}

const data = {
  order_id: "order_01ABC",
  reason: "the payment was refunded",
  entitlement: {
    product: { title: "Studio Preset Pack" },
    line_item: { title: "Fallback line item" },
    digital_product: { name: "Fallback digital product" },
  },
}

describe("digital download email templates", () => {
  // The plugin emits exactly these ids from its delivery workflow and
  // entitlement service. A new plugin template must show up here, and a
  // removed one must be deleted, so drift fails this test instead of silently
  // turning into an unsupported-template skip at runtime.
  it("declares exactly the templates the plugin emits", () => {
    expect([...DIGITAL_DOWNLOAD_EMAIL_TEMPLATES].sort()).toEqual([
      "digital-downloads-delivery",
      "digital-downloads-expired",
      "digital-downloads-reissued",
      "digital-downloads-revoked",
    ])
  })

  it("recognises every declared template and nothing else", () => {
    for (const template of DIGITAL_DOWNLOAD_EMAIL_TEMPLATES) {
      expect(isDigitalDownloadEmailTemplate(template)).toBe(true)
    }

    for (const template of [
      "order-created-template",
      "customer-password-reset",
      "invite-created",
      "digital-downloads-delivery-extra",
      "DIGITAL-DOWNLOADS-DELIVERY",
      "",
    ]) {
      expect(isDigitalDownloadEmailTemplate(template)).toBe(false)
    }
  })

  it("gives every declared template its own subject", () => {
    const subjects = DIGITAL_DOWNLOAD_EMAIL_TEMPLATES.map(
      (template) => renderDigitalDownloadEmail(template, data, options).subject
    )

    expect(subjects.every((subject) => subject.trim().length > 0)).toBe(true)
    expect(new Set(subjects).size).toBe(DIGITAL_DOWNLOAD_EMAIL_TEMPLATES.length)
  })

  it("links delivery and reissue emails to the library", () => {
    for (const template of [
      "digital-downloads-delivery",
      "digital-downloads-reissued",
    ]) {
      const content = renderDigitalDownloadEmail(template, data, options)

      expect(content.text).toContain("Studio Preset Pack")
      expect(content.text).toContain(
        "https://shop.example.com/account/orders/details/order_01ABC"
      )
      expect(content.html).toContain("Open digital library")
    }
  })

  it("keeps the guest capability in the fragment only", () => {
    const token = "guest-token-0123456789abcdef"
    const content = renderDigitalDownloadEmail(
      "digital-downloads-delivery",
      { ...data, guest_access_token: token },
      options
    )

    expect(content.text).toContain(
      `https://shop.example.com/digital-access#token=${token}`
    )
    expect(content.text).not.toContain(`?token=${token}`)
    expect(content.html).toContain(`#token=${token}`)
  })

  it("escapes titles and reasons in the html body", () => {
    const content = renderDigitalDownloadEmail(
      "digital-downloads-revoked",
      {
        reason: "<script>alert(1)</script>",
        entitlement: { product: { title: "A & B <c>" } },
      },
      options
    )

    expect(content.html).not.toContain("<script>")
    expect(content.html).toContain("A &amp; B &lt;c&gt;")
  })

  it("still rejects an unregistered template when rendering directly", () => {
    expect(() =>
      renderDigitalDownloadEmail("order-created-template", {}, options)
    ).toThrow(MedusaError)
  })

  it("accepts loopback http but rejects other insecure or credentialed origins", () => {
    expect(() =>
      validateDigitalDownloadEmailOptions({
        ...options,
        storefrontBaseUrl: "http://localhost:8000",
      })
    ).not.toThrow()

    for (const storefrontBaseUrl of [
      "http://shop.example.com",
      "https://user:secret@shop.example.com",
      "ftp://shop.example.com",
    ]) {
      expect(() =>
        validateDigitalDownloadEmailOptions({ ...options, storefrontBaseUrl })
      ).toThrow(MedusaError)
    }
  })

  it("rejects paths that leave the storefront origin", () => {
    expect(() =>
      validateDigitalDownloadEmailOptions({
        ...options,
        guestAccessPath: "https://attacker.example.com/digital-access",
      })
    ).toThrow(MedusaError)
  })
})
