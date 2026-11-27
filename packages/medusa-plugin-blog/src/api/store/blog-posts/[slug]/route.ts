import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "blog_post",
    fields: [
      "id",
      "title",
      "slug",
      "excerpt",
      "content",
      "cover_image",
      "featured",
      "seo_title",
      "seo_description",
      "published_at",
      "created_at",
      "updated_at",
      "category.id",
      "category.name",
      "category.handle",
      "products.id",
    ],
    filters: {
      slug: req.params.slug,
      status: "published",
    },
  })

  const post = data[0]
  if (!post) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Blog post "${req.params.slug}" was not found`
    )
  }

  res.json({ post })
}
