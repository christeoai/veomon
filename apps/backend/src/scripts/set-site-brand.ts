/**
 * One-off content update: names the store "Demo Store" in the CMS site layout
 * and gives the storefront header something to link to.
 *
 *   npx medusa exec ./src/scripts/set-site-brand.ts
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

export default async function setSiteBrand({ container }: ExecArgs) {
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
    brand_name: "Demo Store",
    // The saved logo file is gone, so the header falls back to the name.
    logo_url: null,
    announcement: "Free shipping on orders over €75",
    nav_links: [
      { label: "Home", type: "internal", value: "/" },
      { label: "Shop", type: "internal", value: "/store" },
      { label: "Journal", type: "internal", value: "/blog" },
    ],
    copyright: "© 2026 Demo Store",
  })

  console.log("Site layout updated.")
}
