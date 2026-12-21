export enum PageStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
}

/** Puck `Data` payload stored in `content_json`. */
export interface PageContent {
  content: PageContentItem[]
  root: Record<string, unknown>
  zones?: Record<string, unknown>
}

export interface PageContentItem {
  type: string
  props: Record<string, unknown>
}

export interface CreateCmsPageInput {
  title: string
  slug: string
  content_json?: PageContent
  status?: PageStatus
  seo_title?: string | null
  seo_description?: string | null
  seo_image?: string | null
  noindex?: boolean
  published_at?: string | Date | null
}

export interface UpdateCmsPageInput
  extends Partial<Omit<CreateCmsPageInput, "slug">> {
  id: string
  slug?: string
}

/**
 * `internal` points at a storefront route (`/store`), `cms` at the slug of a
 * CMS page, and `external` at an absolute http(s) URL.
 */
export type SiteLinkType = "internal" | "cms" | "external"

export interface SiteLink {
  label: string
  type: SiteLinkType
  value: string
}

/**
 * `categories` and `collections` keep reading Medusa at render time instead of
 * freezing a copy of the catalog into the stored settings.
 */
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

export interface UpdateSiteLayoutInput {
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

export interface SiteLayoutRecord extends UpdateSiteLayoutInput {
  id: string
  created_at?: string | Date
  updated_at?: string | Date
}

