import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import type { CreateBlogPostInput } from "../types/blog"
import {
  createPostStep,
  deletePostStep,
} from "./steps/post-steps"
import { syncPostProductsStep } from "./steps/sync-post-products"

export const createPostWorkflow = createWorkflow(
  "create-post",
  (input: CreateBlogPostInput) => {
    const post = createPostStep(input)

    syncPostProductsStep(
      transform({ post, input }, ({ post, input }) => ({
        postId: post.id,
        productIds: input.product_ids ?? [],
      }))
    )

    return new WorkflowResponse(post)
  }
)

export const deletePostWorkflow = createWorkflow(
  "delete-post",
  (input: { id: string }) => {
    syncPostProductsStep(
      transform({ input }, ({ input }) => ({
        postId: input.id,
        productIds: [] as string[],
      }))
    )

    const result = deletePostStep(input)
    return new WorkflowResponse(result)
  }
)
