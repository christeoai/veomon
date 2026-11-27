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
  published_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export const EMPTY_CONTENT: CmsPageContent = {
  content: [],
  root: {},
}
