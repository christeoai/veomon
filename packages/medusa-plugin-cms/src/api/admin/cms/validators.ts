import { z } from "@medusajs/framework/zod"

const nullableString = z.string().trim().nullish()

const puckDataSchema = z.object({
  content: z
    .array(
      z.object({
        type: z.string(),
        props: z.record(z.string(), z.unknown()),
      })
    )
    .default([]),
  root: z.record(z.string(), z.unknown()).default({}),
  zones: z.record(z.string(), z.unknown()).optional(),
})

export const createPageSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1).optional(),
  content_json: puckDataSchema.optional(),
  status: z.enum(["draft", "published"]).optional(),
  seo_title: nullableString,
  seo_description: nullableString,
  published_at: z.string().datetime().nullish(),
})

export const updatePageSchema = createPageSchema.partial()
