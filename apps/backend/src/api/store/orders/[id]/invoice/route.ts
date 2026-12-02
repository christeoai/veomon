import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  PDFDocument,
  PDFFont,
  PDFImage,
  rgb,
  StandardFonts,
} from "pdf-lib"

type InvoiceAddress = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
}

type SiteLayout = {
  brand_name?: string | null
  logo_url?: string | null
  vat_number?: string | null
  company_address?: string | null
}

type InvoiceItem = {
  title?: string | null
  quantity?: number | null
  unit_price?: number | null
  total?: number | null
}

type InvoiceOrder = {
  id: string
  display_id?: number | null
  email?: string | null
  customer_id?: string | null
  created_at?: string | Date | null
  currency_code: string
  subtotal?: number | null
  item_subtotal?: number | null
  shipping_subtotal?: number | null
  shipping_total?: number | null
  tax_total?: number | null
  discount_subtotal?: number | null
  discount_total?: number | null
  total?: number | null
  items?: InvoiceItem[] | null
  shipping_address?: InvoiceAddress | null
  billing_address?: InvoiceAddress | null
  customer?: { has_account?: boolean | null } | null
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 50
// Keeps the store details clear of the right-aligned invoice meta.
const STORE_COLUMN_WIDTH = 250

const formatMoney = (
  amount: number | null | undefined,
  currencyCode: string
) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode.toUpperCase(),
  }).format(amount ?? 0)

const formatAddress = (address?: InvoiceAddress | null): string[] => {
  if (!address) {
    return []
  }

  const name = [address.first_name, address.last_name]
    .filter(Boolean)
    .join(" ")

  return [
    name,
    address.company,
    address.address_1,
    address.address_2,
    [address.postal_code, address.city].filter(Boolean).join(" "),
    address.province,
    address.country_code?.toUpperCase(),
  ].filter((line): line is string => Boolean(line && line.trim()))
}

const wrapText = (
  text: string,
  maxWidth: number,
  font: PDFFont,
  size: number
): string[] => {
  const lines: string[] = []
  let line = ""

  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word

    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate
    } else {
      if (line) {
        lines.push(line)
      }
      line = word
    }
  }

  if (line) {
    lines.push(line)
  }

  return lines.length ? lines : [""]
}

/**
 * Ownership: a customer order (the customer has an account) is readable only
 * by that customer. A guest checkout still gets a customer record in Medusa,
 * so `customer_id` alone is not enough; a customer without an account marks a
 * guest order, whose unguessable id is the secret. Draft orders are excluded.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "customer_id",
      "created_at",
      "currency_code",
      "subtotal",
      "item_subtotal",
      "shipping_subtotal",
      "shipping_total",
      "tax_total",
      "discount_subtotal",
      "discount_total",
      "total",
      "items.title",
      "items.quantity",
      "items.unit_price",
      "items.total",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.company",
      "shipping_address.address_1",
      "shipping_address.address_2",
      "shipping_address.city",
      "shipping_address.province",
      "shipping_address.postal_code",
      "shipping_address.country_code",
      "billing_address.first_name",
      "billing_address.last_name",
      "billing_address.company",
      "billing_address.address_1",
      "billing_address.address_2",
      "billing_address.city",
      "billing_address.province",
      "billing_address.postal_code",
      "billing_address.country_code",
      "customer.has_account",
    ],
    filters: {
      id: req.params.id,
      is_draft_order: false,
    },
  })

  const order = data[0] as InvoiceOrder | undefined
  const customerId = req.auth_context?.actor_id

  if (!order) {
    res.status(404).json({ message: "Order not found" })
    return
  }

  const isGuestOrder =
    !order.customer_id || order.customer?.has_account === false

  if (!isGuestOrder && order.customer_id !== customerId) {
    res.status(404).json({ message: "Order not found" })
    return
  }

  // Branding is optional: without a CMS module or a saved layout the invoice
  // simply omits the store details.
  let siteLayout: SiteLayout | null = null

  try {
    const cms = req.scope.resolve<{
      getSiteLayout: () => Promise<SiteLayout | null>
    }>("cms")
    siteLayout = await cms.getSiteLayout()
  } catch {
    // The order still gets its invoice.
  }

  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold)

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  let cursorY = PAGE_HEIGHT - MARGIN
  const contentRight = PAGE_WIDTH - MARGIN

  const saveLine = () => {
    page.drawLine({
      start: { x: MARGIN, y: cursorY },
      end: { x: contentRight, y: cursorY },
      thickness: 0.5,
      color: rgb(0.85, 0.85, 0.85),
    })
  }

  const drawRight = (
    text: string,
    rightX: number,
    y: number,
    size: number,
    useBold = false
  ) => {
    const activeFont = useBold ? boldFont : font
    page.drawText(text, {
      x: rightX - activeFont.widthOfTextAtSize(text, size),
      y,
      size,
      font: activeFont,
    })
  }

  // pdf-lib only embeds PNG and JPEG, and the upload's content type is not
  // reliable, so sniff the magic bytes and skip anything else.
  const embedLogo = async (): Promise<PDFImage | null> => {
    const url = siteLayout?.logo_url

    if (!url) {
      return null
    }

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(5000),
      })

      if (!response.ok) {
        return null
      }

      const bytes = new Uint8Array(await response.arrayBuffer())

      if (bytes[0] === 0x89 && bytes[1] === 0x50) {
        return await pdf.embedPng(bytes)
      }

      if (bytes[0] === 0xff && bytes[1] === 0xd8) {
        return await pdf.embedJpg(bytes)
      }
    } catch {
      return null
    }

    return null
  }

  const drawStoreHeader = async (): Promise<number> => {
    let y = PAGE_HEIGHT - MARGIN
    const logo = await embedLogo()

    if (logo) {
      const scaled = logo.scaleToFit(150, 48)
      page.drawImage(logo, {
        x: MARGIN,
        y: y - scaled.height,
        width: scaled.width,
        height: scaled.height,
      })
      y -= scaled.height + 10
    }

    const brandName = siteLayout?.brand_name?.trim()

    if (brandName) {
      for (const line of wrapText(
        brandName,
        STORE_COLUMN_WIDTH,
        boldFont,
        14
      )) {
        page.drawText(line, { x: MARGIN, y: y - 14, size: 14, font: boldFont })
        y -= 17
      }
      y -= 8
    }

    const addressLines = (siteLayout?.company_address ?? "")
      .split(/\r?\n/)
      .flatMap((line) => wrapText(line.trim(), STORE_COLUMN_WIDTH, font, 9))
      .filter((line) => line.trim())
    const vatNumber = siteLayout?.vat_number?.trim()
    const details = vatNumber
      ? [...addressLines, `VAT: ${vatNumber}`]
      : addressLines

    for (const line of details) {
      page.drawText(line, {
        x: MARGIN,
        y: y - 9,
        size: 9,
        font,
        color: rgb(0.3, 0.3, 0.3),
      })
      y -= 12
    }

    return y
  }

  const storeHeaderBottom = await drawStoreHeader()

  const addPage = () => {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    cursorY = PAGE_HEIGHT - MARGIN
  }

  const invoiceNumber = order.display_id ?? order.id

  drawRight("INVOICE", contentRight, cursorY - 20, 22, true)
  cursorY -= 44
  drawRight(`Invoice #${invoiceNumber}`, contentRight, cursorY, 10)
  cursorY -= 14
  drawRight(
    `Date: ${new Date(order.created_at ?? Date.now()).toDateString()}`,
    contentRight,
    cursorY,
    10
  )

  cursorY = Math.min(cursorY, storeHeaderBottom) - 42
  page.drawText("Billed to", { x: MARGIN, y: cursorY, size: 12, font: boldFont })
  cursorY -= 17

  const billedLines = [
    ...formatAddress(order.billing_address ?? order.shipping_address),
    order.email,
  ].filter((line): line is string => Boolean(line))

  for (const line of billedLines) {
    page.drawText(line, { x: MARGIN, y: cursorY, size: 10, font })
    cursorY -= 14
  }

  cursorY -= 20
  page.drawText("Item", { x: MARGIN, y: cursorY, size: 10, font: boldFont })
  drawRight("Amount", contentRight, cursorY, 10, true)
  cursorY -= 7
  saveLine()
  cursorY -= 18

  const items = order.items ?? []

  for (const item of items) {
    const quantity = item.quantity ?? 0
    const amount = item.total ?? (item.unit_price ?? 0) * quantity
    const titleLines = wrapText(
      `${quantity} x ${item.title ?? "Item"}`,
      320,
      font,
      10
    )

    if (cursorY - titleLines.length * 13 < 90) {
      addPage()
    }

    titleLines.forEach((line, index) => {
      page.drawText(line, {
        x: MARGIN,
        y: cursorY - index * 13,
        size: 10,
        font,
      })
    })
    drawRight(
      formatMoney(amount, order.currency_code),
      contentRight,
      cursorY,
      10
    )
    cursorY -= titleLines.length * 13 + 7
  }

  if (items.length === 0) {
    page.drawText("No items", { x: MARGIN, y: cursorY, size: 10, font })
    cursorY -= 14
  }

  cursorY -= 18
  const labelRight = contentRight - 130

  const totalRow = (label: string, value: string, useBold = false) => {
    if (cursorY < 90) {
      addPage()
    }

    drawRight(label, labelRight, cursorY, 10, useBold)
    drawRight(value, contentRight, cursorY, 10, useBold)
    cursorY -= 15
  }

  totalRow(
    "Subtotal",
    formatMoney(order.item_subtotal ?? order.subtotal, order.currency_code)
  )

  if ((order.discount_subtotal ?? order.discount_total ?? 0) > 0) {
    totalRow(
      "Discount",
      `- ${formatMoney(
        order.discount_subtotal ?? order.discount_total,
        order.currency_code
      )}`
    )
  }

  totalRow(
    "Shipping",
    formatMoney(
      order.shipping_subtotal ?? order.shipping_total,
      order.currency_code
    )
  )
  totalRow("Taxes", formatMoney(order.tax_total, order.currency_code))
  totalRow("Total", formatMoney(order.total, order.currency_code), true)

  cursorY -= 40
  if (cursorY < 60) {
    addPage()
  }
  page.drawText("Thank you for your purchase.", {
    x: MARGIN,
    y: cursorY,
    size: 9,
    font,
    color: rgb(0.4, 0.4, 0.4),
  })

  const bytes = await pdf.save()

  res.setHeader("Content-Type", "application/pdf")
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="invoice-${invoiceNumber}.pdf"`
  )
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("Content-Length", String(bytes.length))
  res.send(Buffer.from(bytes))
}
