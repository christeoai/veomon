import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { UpdateCmsPageInput } from "../types/cms"
import { updatePageStep } from "./steps/page-steps"

export const updatePageWorkflow = createWorkflow(
  "update-page",
  (input: UpdateCmsPageInput) => {
    const page = updatePageStep(input)
    return new WorkflowResponse(page)
  }
)
