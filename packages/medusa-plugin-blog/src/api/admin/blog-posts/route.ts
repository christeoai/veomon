import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import BlogModuleService from "../../../modules/blog/service"
import { BLOG_MODULE } from "../../../modules/blog"
import { slugify } from "../../../lib/slugify"
import type { PostStatus } from "../../../types/blog"
import { createPostWorkflow } from "../../../workflows/create-post"
import { parseBody, parsePagination } from "../../utils"
import { createPostSchema } from "../validators"

const POST_FIELDS = [
  "id",
  "title",
  "slug",
  "excerpt",
  "content",
  "status",
  "featured",
  "cover_image",
  "seo_title",
  "seo_description",
  "related_posts",
  "published_at",
  "created_at",
  "updated_at",
  "category.id",
  "category.name",
  "category.handle",
  "products.id",
  "products.title",
  "products.handle",
  "products.thumbnail",
]

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { take, skip } = parsePagination(req.query as Record<string, unknown>)

  const filters: Record<string, unknown> = {}
  if (req.query.status) {
    filters.status = req.query.status
  }
  if (req.query.category_id) {
    filters.category_id = req.query.category_id
  }

  const { data, metadata } = await query.graph({
    entity: "blog_post",
    fields: POST_FIELDS,
    filters,
    pagination: {
      skip,
      take,
      order: { created_at: "DESC" },
    },
  })

  res.json({
    posts: data.map((post) => ({
      ...post,
      related_post_ids: post.related_posts?.ids ?? [],
    })),
    count: metadata?.count ?? data.length,
    offset: skip,
    limit: take,
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(createPostSchema, req.body)
  const service = req.scope.resolve<BlogModuleService>(BLOG_MODULE)
  const slug = slugify(body.slug || body.title)

  if (!slug) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A slug could not be generated from the title"
    )
  }

  const existing = await service.listBlogPosts({ slug })
  if (existing.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `A post with the slug "${slug}" already exists`
    )
  }

  const { result } = await createPostWorkflow(req.scope).run({
    input: {
      ...body,
      slug,
      status: body.status as PostStatus | undefined,
      published_at: body.published_at
        ? new Date(body.published_at)
        : undefined,
    },
  })

  res.status(200).json({ post: result })
}
