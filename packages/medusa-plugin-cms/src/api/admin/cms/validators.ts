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
  seo_image: nullableString,
  noindex: z.boolean().optional(),
  published_at: z.string().datetime().nullish(),
})

export const updatePageSchema = createPageSchema.partial()

const linkTypes = ["internal", "cms", "external"] as const

const siteLinkSchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    type: z.enum(linkTypes),
    value: z.string().trim().min(1).max(500),
  })
  .superRefine((link, ctx) => {
    if (link.type === "internal" && !link.value.startsWith("/")) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Internal links must start with / (for example /store)",
      })
    }

    if (link.type === "external" && !/^https?:\/\/\S+$/i.test(link.value)) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "External links must be absolute http(s) URLs",
      })
    }

    if (link.type === "cms" && link.value.includes("/")) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "CMS links take the page slug, without a leading slash",
      })
    }
  })

export const siteLayoutSchema = z.object({
  brand_name: z.string().trim().min(1).max(80),
  logo_url: nullableString,
  vat_number: z.string().trim().max(40).nullish(),
  company_address: z.string().trim().max(500).nullish(),
  announcement: z.string().trim().max(200).nullish(),
  nav_links: z.array(siteLinkSchema).max(12).default([]),
  footer_columns: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(80),
        source: z.enum(["links", "categories", "collections"]),
        links: z.array(siteLinkSchema).max(20).default([]),
      })
    )
    .max(6)
    .default([]),
  social_links: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        href: z
          .string()
          .trim()
          .max(500)
          .refine((value) => /^https?:\/\/\S+$/i.test(value), {
            message: "Social links must be absolute http(s) URLs",
          }),
      })
    )
    .max(8)
    .default([]),
  copyright: z.string().trim().max(200).nullish(),
})
