import { z } from "@medusajs/framework/zod"

const nullableString = z.string().trim().nullish()

export const createPostSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1).optional(),
  content: z.string().default(""),
  excerpt: nullableString,
  status: z.enum(["draft", "published"]).optional(),
  featured: z.boolean().optional(),
  cover_image: nullableString,
  seo_title: nullableString,
  seo_description: nullableString,
  published_at: z.string().datetime().nullish(),
  category_id: z.string().nullish(),
  product_ids: z.array(z.string()).optional(),
  related_post_ids: z.array(z.string()).optional(),
})

export const updatePostSchema = createPostSchema.partial().extend({
  content: z.string().optional(),
})

export const createCategorySchema = z.object({
  name: z.string().trim().min(1),
  handle: z.string().trim().min(1).optional(),
  description: nullableString,
  rank: z.number().int().optional(),
})

export const updateCategorySchema = createCategorySchema.partial()

export const registerMediaSchema = z.object({
  files: z
    .array(
      z.object({
        file_id: z.string().trim().min(1),
        url: z.string().trim().min(1),
        filename: z.string().trim().min(1),
      })
    )
    .min(1),
})
