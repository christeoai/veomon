import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data, metadata } = await query.graph({
    entity: "cms_page",
    fields: ["id", "title", "slug", "noindex", "published_at", "updated_at"],
    filters: { status: "published" },
    pagination: { take: 100, skip: 0, order: { created_at: "DESC" } },
  })

  res.json({
    pages: data,
    count: metadata?.count ?? data.length,
  })
}
