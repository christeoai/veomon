import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import type { UpdateBlogPostInput } from "../types/blog"
import { updatePostStep } from "./steps/post-steps"
import { syncPostProductsStep } from "./steps/sync-post-products"

export const updatePostWorkflow = createWorkflow(
  "update-post",
  (input: UpdateBlogPostInput) => {
    const post = updatePostStep(input)

    syncPostProductsStep(
      transform({ post, input }, ({ post, input }) => ({
        postId: post.id,
        productIds: input.product_ids ?? [],
      }))
    )

    return new WorkflowResponse(post)
  }
)
