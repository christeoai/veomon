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
import { createCategoryWorkflow } from "../../../workflows/categories"
import { parseBody, parsePagination } from "../../utils"
import { createCategorySchema } from "../validators"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { take, skip } = parsePagination(req.query as Record<string, unknown>)

  const { data, metadata } = await query.graph({
    entity: "blog_category",
    fields: ["*", "posts.id"],
    pagination: {
      skip,
      take,
      order: { rank: "ASC", created_at: "DESC" },
    },
  })

  res.json({
    categories: data,
    count: metadata?.count ?? data.length,
    offset: skip,
    limit: take,
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(createCategorySchema, req.body)
  const service = req.scope.resolve<BlogModuleService>(BLOG_MODULE)
  const handle = slugify(body.handle || body.name)

  if (!handle) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A handle could not be generated from the name"
    )
  }

  const existing = await service.listBlogCategories({ handle })
  if (existing.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `A category with the handle "${handle}" already exists`
    )
  }

  const { result } = await createCategoryWorkflow(req.scope).run({
    input: { ...body, handle },
  })

  res.json({ category: result })
}
