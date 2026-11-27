import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { parsePagination } from "../../utils"

const LIST_FIELDS = [
  "id",
  "title",
  "slug",
  "excerpt",
  "cover_image",
  "featured",
  "published_at",
  "created_at",
  "category.id",
  "category.name",
  "category.handle",
]

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { take, skip } = parsePagination(req.query as Record<string, unknown>)

  const filters: Record<string, unknown> = { status: "published" }
  const categoryHandle = req.query.category as string | undefined
  const categoryId = req.query.category_id as string | undefined

  if (categoryId) {
    filters.category_id = categoryId
  } else if (categoryHandle) {
    const { data: categories } = await query.graph({
      entity: "blog_category",
      fields: ["id"],
      filters: { handle: categoryHandle },
    })

    if (!categories.length) {
      res.json({ posts: [], count: 0, offset: skip, limit: take })
      return
    }

    filters.category_id = categories[0].id
  }

  const { data, metadata } = await query.graph({
    entity: "blog_post",
    fields: LIST_FIELDS,
    filters,
    pagination: {
      skip,
      take,
      order: { published_at: "DESC", created_at: "DESC" },
    },
  })

  res.json({
    posts: data,
    count: metadata?.count ?? data.length,
    offset: skip,
    limit: take,
  })
}
