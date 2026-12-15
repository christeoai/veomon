export type PostStatusValue = "draft" | "published"

export type BlogCategory = {
  id: string
  name: string
  handle: string
  description?: string | null
  rank?: number
  posts?: { id: string }[]
}

export type BlogMediaFile = {
  id: string
  url: string
  filename: string
  posts?: { id: string; title: string }[]
}

export type BlogProductRef = {
  id: string
  title?: string | null
  handle?: string | null
  thumbnail?: string | null
}

export type BlogPost = {
  id: string
  title: string
  slug: string
  excerpt?: string | null
  content: string
  status: PostStatusValue
  featured?: boolean
  cover_image?: string | null
  seo_title?: string | null
  seo_description?: string | null
  published_at?: string | null
  category?: BlogCategory | null
  products?: BlogProductRef[]
  related_post_ids?: string[]
}
