import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { deletePageStep } from "./steps/page-steps"

export const deletePageWorkflow = createWorkflow(
  "delete-page",
  (input: { id: string }) => {
    const result = deletePageStep(input)
    return new WorkflowResponse(result)
  }
)
