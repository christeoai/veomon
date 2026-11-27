import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { CreateCmsPageInput } from "../types/cms"
import { createPageStep } from "./steps/page-steps"

export const createPageWorkflow = createWorkflow(
  "create-page",
  (input: CreateCmsPageInput) => {
    const page = createPageStep(input)
    return new WorkflowResponse(page)
  }
)
