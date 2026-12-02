import type { SiteLayout } from "./types"

/**
 * Rendered whenever the CMS has no saved site layout, so a fresh install looks
 * exactly like the starter. Keep in sync with DEFAULT_SITE_LAYOUT in
 * packages/medusa-plugin-cms/src/admin/routes/cms/types.ts.
 */
export const DEFAULT_SITE_LAYOUT: SiteLayout = {
  brand_name: "Medusa Store",
  logo_url: null,
  vat_number: null,
  company_address: null,
  announcement: null,
  nav_links: [{ label: "Journal", type: "internal", value: "/blog" }],
  footer_columns: [
    { title: "Categories", source: "categories", links: [] },
    { title: "Collections", source: "collections", links: [] },
    {
      title: "Customer service",
      source: "links",
      links: [
        { label: "Shipping information", type: "internal", value: "/shipping" },
        { label: "Return policy", type: "internal", value: "/returns" },
        { label: "Terms of service", type: "internal", value: "/terms" },
        { label: "Privacy policy", type: "internal", value: "/privacy" },
        { label: "Contact", type: "internal", value: "/contact" },
        { label: "Journal", type: "internal", value: "/blog" },
        { label: "Search", type: "internal", value: "/search" },
      ],
    },
    {
      title: "Medusa",
      source: "links",
      links: [
        { label: "GitHub", type: "external", value: "https://github.com/medusajs" },
        {
          label: "Documentation",
          type: "external",
          value: "https://docs.medusajs.com",
        },
        {
          label: "Source code",
          type: "external",
          value: "https://github.com/medusajs/dtc-starter",
        },
      ],
    },
  ],
  social_links: [],
  copyright: null,
}
