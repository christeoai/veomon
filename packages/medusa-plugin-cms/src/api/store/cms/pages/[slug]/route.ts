import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

const PUBLISHED_FIELDS = [
  "id",
  "title",
  "slug",
  "content_json",
  "seo_title",
  "seo_description",
  "seo_image",
  "noindex",
  "published_at",
  "updated_at",
]

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "cms_page",
    fields: PUBLISHED_FIELDS,
    filters: {
      slug: req.params.slug,
      status: "published",
    },
  })

  const page = data[0]
  if (!page) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `CMS page "${req.params.slug}" was not found`
    )
  }

  res.json({ page })
}
