import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { UpdateSiteLayoutInput } from "../types/cms"
import { updateSiteLayoutStep } from "./steps/layout-steps"

export const updateSiteLayoutWorkflow = createWorkflow(
  "update-site-layout",
  (input: UpdateSiteLayoutInput) => {
    const layout = updateSiteLayoutStep(input)
    return new WorkflowResponse(layout)
  }
)
