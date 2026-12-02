import { model } from "@medusajs/framework/utils"

/**
 * Storefront header/footer settings. There is at most one row; the service
 * always reads the oldest one, and the storefront falls back to its defaults
 * when no row exists yet.
 */
const SiteLayout = model.define("cms_site_layout", {
  id: model.id({ prefix: "cmslayout" }).primaryKey(),
  brand_name: model.text(),
  logo_url: model.text().nullable(),
  vat_number: model.text().nullable(),
  company_address: model.text().nullable(),
  announcement: model.text().nullable(),
  nav_links: model.json(),
  footer_columns: model.json(),
  social_links: model.json(),
  copyright: model.text().nullable(),
})

export default SiteLayout
