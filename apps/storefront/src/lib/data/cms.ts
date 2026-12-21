"use server"

import { sdk } from "@lib/config"
import { CMS_PAGES_CACHE } from "./cache"

export type CmsBlockType =
  | "HeroBanner"
  | "ProductShowcase"
  | "ImageTextSplit"
  | "RichText"
  | "FAQAccordion"
  | "CTABanner"
  | string

export type CmsBlock = {
  type: CmsBlockType
  props: Record<string, unknown> & { id?: string }
}

export type CmsPageContent = {
  content: CmsBlock[]
  root: Record<string, unknown>
  zones?: Record<string, unknown>
}

export type CmsPage = {
  id: string
  title: string
  slug: string
  content_json: CmsPageContent | null
  seo_title?: string | null
  seo_description?: string | null
  seo_image?: string | null
  noindex?: boolean | null
  published_at?: string | null
  updated_at?: string | null
}

export type CmsPageSummary = {
  id: string
  title: string
  slug: string
  noindex?: boolean | null
  published_at?: string | null
  updated_at?: string | null
}

const requestCmsPage = async (
  slug: string,
  init: { cache?: RequestCache; next?: { revalidate?: number } }
): Promise<CmsPage | null> =>
  sdk.client
    .fetch<{ page: CmsPage }>(
      `/store/cms/pages/${encodeURIComponent(slug)}`,
      {
        method: "GET",
        ...init,
      }
    )
    .then(({ page }) => page ?? null)
    .catch(() => null)

/**
 * Read for /p/<slug>. Unpublished pages must stop rendering immediately, so
 * this bypasses the Next.js data cache instead of revalidating every 60s.
 */
export const getCmsPage = async (slug: string): Promise<CmsPage | null> =>
  requestCmsPage(slug, { cache: "no-store" })

/**
 * Read used by the static homepage takeover. It keeps the 60s window but is
 * tagged, so saving the page in the CMS purges it right away.
 */
export const getCmsHomePage = async (): Promise<CmsPage | null> =>
  requestCmsPage("home", CMS_PAGES_CACHE)

export const listCmsPages = async (): Promise<CmsPageSummary[]> => {
  return sdk.client
    .fetch<{ pages: CmsPageSummary[] }>("/store/cms/pages", {
      method: "GET",
      ...CMS_PAGES_CACHE,
    })
    .then(({ pages }) => pages ?? [])
    .catch(() => [])
}
