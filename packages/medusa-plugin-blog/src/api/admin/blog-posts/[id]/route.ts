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
import type { PostStatus } from "../../../../types/blog"
import { deletePostWorkflow } from "../../../../workflows/create-post"
import { updatePostWorkflow } from "../../../../workflows/update-post"
import { parseBody } from "../../../utils"
import { updatePostSchema } from "../../validators"

const POST_FIELDS = [
  "*",
  "category.*",
  "products.id",
  "products.title",
  "products.handle",
  "products.thumbnail",
]

const retrieveBlogPost = async (
  req: MedusaRequest,
  id: string
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "blog_post",
    fields: POST_FIELDS,
    filters: { id },
  })

  const post = data[0]
  if (!post) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Blog post with id ${id} was not found`
    )
  }

  return {
    ...post,
    related_post_ids: post.related_posts?.ids ?? [],
  }
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const post = await retrieveBlogPost(req, req.params.id)
  res.json({ post })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(updatePostSchema, req.body)
  const id = req.params.id
  const service = req.scope.resolve<BlogModuleService>(BLOG_MODULE)

  await retrieveBlogPost(req, id)

  const slug = body.slug ? slugify(body.slug || body.title || "") : undefined
  if (body.slug !== undefined && !slug) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A slug could not be generated"
    )
  }

  if (slug) {
    const existing = await service.listBlogPosts({ slug })
    if (existing.some((post) => post.id !== id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `A post with the slug "${slug}" already exists`
      )
    }
  }

  const { result } = await updatePostWorkflow(req.scope).run({
    input: {
      ...body,
      id,
      status: body.status as PostStatus | undefined,
      ...(slug ? { slug } : {}),
      published_at: body.published_at
        ? new Date(body.published_at)
        : body.published_at,
    },
  })

  res.json({ post: result })
}

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const id = req.params.id
  await retrieveBlogPost(req, id)

  const { result } = await deletePostWorkflow(req.scope).run({
    input: { id },
  })

  res.json({ id: result.id, object: "blog_post", deleted: true })
}
