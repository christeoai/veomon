"use server"

import { sdk } from "@lib/config"

export type BlogCategory = {
  id: string
  name: string
  handle: string
  description?: string | null
  rank?: number
  posts?: { id: string }[]
}

export type BlogPostSummary = {
  id: string
  title: string
  slug: string
  excerpt?: string | null
  cover_image?: string | null
  featured?: boolean
  published_at?: string | null
  created_at?: string | null
  category?: BlogCategory | null
}

export type BlogPost = BlogPostSummary & {
  content: string
  seo_title?: string | null
  seo_description?: string | null
  updated_at?: string | null
  products?: { id: string }[]
  related_post_ids?: string[]
  related_posts?: BlogPostSummary[]
}

export const listBlogCategories = async (): Promise<BlogCategory[]> => {
  return sdk.client
    .fetch<{ categories: BlogCategory[] }>("/store/blog-categories", {
      method: "GET",
      next: { revalidate: 60 },
    })
    .then(({ categories }) => categories ?? [])
    .catch(() => [])
}

export const listBlogPosts = async ({
  category,
  limit = 12,
  offset = 0,
}: {
  category?: string
  limit?: number
  offset?: number
} = {}): Promise<{ posts: BlogPostSummary[]; count: number }> => {
  return sdk.client
    .fetch<{ posts: BlogPostSummary[]; count: number }>("/store/blog-posts", {
      method: "GET",
      query: {
        limit,
        offset,
        ...(category ? { category } : {}),
      },
      next: { revalidate: 60 },
    })
    .then(({ posts, count }) => ({ posts: posts ?? [], count: count ?? 0 }))
    .catch(() => ({ posts: [], count: 0 }))
}

export const getBlogPost = async (
  slug: string
): Promise<BlogPost | null> => {
  return sdk.client
    .fetch<{ post: BlogPost }>(`/store/blog-posts/${encodeURIComponent(slug)}`, {
      method: "GET",
      next: { revalidate: 60 },
    })
    .then(({ post }) => post ?? null)
    .catch(() => null)
}
