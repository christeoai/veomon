import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { deleteBlogMediaStep } from "./steps/media-steps"

export const deleteBlogMediaWorkflow = createWorkflow(
  "delete-blog-media",
  (input: { id: string }) => {
    const result = deleteBlogMediaStep(input)

    return new WorkflowResponse(result)
  }
)
