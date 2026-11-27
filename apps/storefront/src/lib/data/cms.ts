"use server"

import { sdk } from "@lib/config"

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
  published_at?: string | null
  updated_at?: string | null
}

export type CmsPageSummary = {
  id: string
  title: string
  slug: string
  published_at?: string | null
  updated_at?: string | null
}

export const getCmsPage = async (slug: string): Promise<CmsPage | null> => {
  return sdk.client
    .fetch<{ page: CmsPage }>(
      `/store/cms/pages/${encodeURIComponent(slug)}`,
      {
        method: "GET",
        next: { revalidate: 60 },
      }
    )
    .then(({ page }) => page ?? null)
    .catch(() => null)
}

export const listCmsPages = async (): Promise<CmsPageSummary[]> => {
  return sdk.client
    .fetch<{ pages: CmsPageSummary[] }>("/store/cms/pages", {
      method: "GET",
      next: { revalidate: 60 },
    })
    .then(({ pages }) => pages ?? [])
    .catch(() => [])
}
