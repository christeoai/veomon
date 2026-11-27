import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createBlogMediaStep,
  type CreateBlogMediaInput,
} from "./steps/media-steps"

export const createBlogMediaWorkflow = createWorkflow(
  "create-blog-media",
  (input: CreateBlogMediaInput) => {
    const media = createBlogMediaStep(input)

    return new WorkflowResponse(media)
  }
)
