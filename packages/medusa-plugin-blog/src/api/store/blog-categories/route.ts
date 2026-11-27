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

  const { data } = await query.graph({
    entity: "blog_category",
    fields: ["id", "name", "handle", "description", "rank", "posts.id"],
    pagination: {
      take: 100,
      order: { rank: "ASC", name: "ASC" },
    },
  })

  res.json({ categories: data })
}
