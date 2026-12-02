export const SITE_LAYOUT_CACHE_TAG = "cms-layout"

export type SiteLinkType = "internal" | "cms" | "external"

export interface SiteLink {
  label: string
  type: SiteLinkType
  value: string
}

export type FooterColumnSource = "links" | "categories" | "collections"

export interface SiteFooterColumn {
  title: string
  source: FooterColumnSource
  links: SiteLink[]
}

export interface SiteSocialLink {
  label: string
  href: string
}

/**
 * Header/footer settings stored by the CMS plugin. `null` reads mean the
 * storefront has never been configured, which falls back to the defaults.
 */
export interface SiteLayout {
  brand_name: string
  logo_url: string | null
  vat_number: string | null
  company_address: string | null
  announcement: string | null
  nav_links: SiteLink[]
  footer_columns: SiteFooterColumn[]
  social_links: SiteSocialLink[]
  copyright: string | null
}
