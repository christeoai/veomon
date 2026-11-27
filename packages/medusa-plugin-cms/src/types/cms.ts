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
  published_at?: string | Date | null
}

export interface UpdateCmsPageInput
  extends Partial<Omit<CreateCmsPageInput, "slug">> {
  id: string
  slug?: string
}
