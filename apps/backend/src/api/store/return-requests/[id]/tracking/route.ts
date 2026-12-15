import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import type { SubmitReturnTrackingSchema } from "../../validators"
import { submitReturnTrackingWorkflow } from "../../../../../workflows/submit-return-tracking"

export async function POST(
  req: AuthenticatedMedusaRequest<SubmitReturnTrackingSchema>,
  res: MedusaResponse
): Promise<void> {
  const { result } = await submitReturnTrackingWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      customer_id: req.auth_context.actor_id,
      tracking_number: req.validatedBody.tracking_number,
      tracking_url: req.validatedBody.tracking_url ?? null,
    },
  })

  res.json({ return_request: result })
}
