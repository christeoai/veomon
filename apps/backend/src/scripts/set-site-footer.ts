/**
 * One-off content update: gives the CMS site layout its footer columns, so the
 * storefront links to the shop categories and the informational pages.
 *
 *   npx medusa exec ./src/scripts/set-site-footer.ts
 *
 * The columns below are the full footer, so re-running the script is safe: it
 * always writes the same value.
 */
import type { ExecArgs } from "@medusajs/framework/types"

type SiteLayoutRecord = {
  id: string
}

type SiteLayoutService = {
  listCmsSiteLayouts: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<SiteLayoutRecord[]>
  updateCmsSiteLayouts: (input: Record<string, unknown>) => Promise<unknown>
}

const internal = (label: string, value: string) => ({
  label,
  type: "internal" as const,
  value,
})

export default async function setSiteFooter({ container }: ExecArgs) {
  const cms = container.resolve<SiteLayoutService>("cms")

  const [layout] = await cms.listCmsSiteLayouts(
    {},
    { take: 1, order: { created_at: "ASC" } }
  )

  if (!layout) {
    console.log("No site layout saved yet - the storefront uses its defaults.")
    return
  }

  await cms.updateCmsSiteLayouts({
    id: layout.id,
    footer_columns: [
      {
        title: "Shop",
        source: "categories",
        links: [internal("All products", "/store")],
      },
      {
        title: "Help",
        source: "links",
        links: [
          internal("About us", "/about"),
          internal("FAQ", "/faq"),
          internal("Shipping", "/shipping"),
          internal("Returns & exchanges", "/returns"),
          internal("Contact", "/contact"),
        ],
      },
      {
        title: "Legal",
        source: "links",
        links: [
          internal("Privacy policy", "/privacy"),
          internal("Terms of service", "/terms"),
        ],
      },
    ],
  })

  console.log("Footer columns updated.")
}
