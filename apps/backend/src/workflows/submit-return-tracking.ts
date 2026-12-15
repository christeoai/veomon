import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import submitReturnTrackingStep, {
  type SubmitReturnTrackingInput,
} from "./steps/submit-return-tracking"

export const submitReturnTrackingWorkflow = createWorkflow(
  "submit-return-tracking",
  function (input: SubmitReturnTrackingInput) {
    const updated = submitReturnTrackingStep(input)

    return new WorkflowResponse(updated)
  }
)
