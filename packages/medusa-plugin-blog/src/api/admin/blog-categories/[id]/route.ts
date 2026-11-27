import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import BlogModuleService from "../../../../modules/blog/service"
import { BLOG_MODULE } from "../../../../modules/blog"
import { slugify } from "../../../../lib/slugify"
import {
  deleteCategoryWorkflow,
  updateCategoryWorkflow,
} from "../../../../workflows/categories"
import { parseBody } from "../../../utils"
import { updateCategorySchema } from "../../validators"

const retrieveBlogCategory = async (req: MedusaRequest, id: string) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "blog_category",
    fields: ["*", "posts.id"],
    filters: { id },
  })

  const category = data[0]
  if (!category) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Blog category with id ${id} was not found`
    )
  }

  return category
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const category = await retrieveBlogCategory(req, req.params.id)
  res.json({ category })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const id = req.params.id
  const body = parseBody(updateCategorySchema, req.body)
  const service = req.scope.resolve<BlogModuleService>(BLOG_MODULE)

  await retrieveBlogCategory(req, id)

  const handle = body.handle ? slugify(body.handle || body.name || "") : undefined

  if (handle !== undefined) {
    if (!handle) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A handle could not be generated"
      )
    }

    const existing = await service.listBlogCategories({ handle })
    if (existing.some((category) => category.id !== id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `A category with the handle "${handle}" already exists`
      )
    }
  }

  const { result } = await updateCategoryWorkflow(req.scope).run({
    input: { ...body, id, ...(handle ? { handle } : {}) },
  })

  res.json({ category: result })
}

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const id = req.params.id
  await retrieveBlogCategory(req, id)

  await deleteCategoryWorkflow(req.scope).run({ input: { id } })

  res.json({ id, object: "blog_category", deleted: true })
}
