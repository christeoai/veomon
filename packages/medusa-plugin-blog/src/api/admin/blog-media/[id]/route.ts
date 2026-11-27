import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { deleteBlogMediaWorkflow } from "../../../../workflows/delete-blog-media"

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const { result } = await deleteBlogMediaWorkflow(req.scope).run({
    input: { id: req.params.id },
  })

  res.json({ id: result.id, object: "blog_media", deleted: true })
}
