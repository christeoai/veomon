export type CmsPageStatus = "draft" | "published"

export interface CmsBlock {
  type: string
  props: Record<string, unknown> & { id?: string }
}

export interface CmsPageContent {
  content: CmsBlock[]
  root: Record<string, unknown>
  zones?: Record<string, unknown>
}

export interface CmsPage {
  id: string
  title: string
  slug: string
  content_json: CmsPageContent | null
  status: CmsPageStatus
  seo_title?: string | null
  seo_description?: string | null
  seo_image?: string | null
  noindex?: boolean
  published_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export const EMPTY_CONTENT: CmsPageContent = {
  content: [],
  root: {},
}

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

export interface SiteLayoutInput {
  brand_name: string
  logo_url: string
  vat_number: string
  company_address: string
  announcement: string
  nav_links: SiteLink[]
  footer_columns: SiteFooterColumn[]
  social_links: SiteSocialLink[]
  copyright: string
}

export interface SiteLayoutRecord {
  id: string
  brand_name: string
  logo_url: string | null
  vat_number: string | null
  company_address: string | null
  announcement: string | null
  nav_links: SiteLink[]
  footer_columns: SiteFooterColumn[]
  social_links: SiteSocialLink[]
  copyright: string | null
  updated_at?: string | null
}

export type CmsPageSummary = {
  id: string
  title: string
  slug: string
  status: CmsPageStatus
}

/**
 * Seeds the form before the layout has ever been saved, so the first save
 * publishes the site as it looks today. Keep in sync with the storefront
 * defaults in apps/storefront/src/modules/layout/defaults.ts.
 */
export const DEFAULT_SITE_LAYOUT: SiteLayoutInput = {
  brand_name: "Medusa Store",
  logo_url: "",
  vat_number: "",
  company_address: "",
  announcement: "",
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
  copyright: "",
}
