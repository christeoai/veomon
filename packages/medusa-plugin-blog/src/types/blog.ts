export enum PostStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
}

export interface CreateBlogPostInput {
  title: string
  slug: string
  content: string
  excerpt?: string | null
  status?: PostStatus
  featured?: boolean
  cover_image?: string | null
  seo_title?: string | null
  seo_description?: string | null
  published_at?: string | Date | null
  category_id?: string | null
  product_ids?: string[]
  related_post_ids?: string[]
}

export interface UpdateBlogPostInput
  extends Partial<Omit<CreateBlogPostInput, "product_ids">> {
  id: string
  product_ids?: string[]
}

export interface CreateBlogCategoryInput {
  name: string
  handle: string
  description?: string | null
  rank?: number
}

export interface UpdateBlogCategoryInput
  extends Partial<CreateBlogCategoryInput> {
  id: string
}
