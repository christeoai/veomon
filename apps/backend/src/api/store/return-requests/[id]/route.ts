import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { RETURN_REQUEST_MODULE } from "../../../../modules/return-request"

type ReturnRequestService = {
  retrieveReturnRequest: (id: string) => Promise<{
    id: string
    customer_id: string
  }>
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const customerId = req.auth_context?.actor_id
  const service = req.scope.resolve<ReturnRequestService>(
    RETURN_REQUEST_MODULE
  )

  let request: { id: string; customer_id: string }

  try {
    request = await service.retrieveReturnRequest(req.params.id)
  } catch {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Request not found")
  }

  // Someone else's request answers like a missing one.
  if (!customerId || request.customer_id !== customerId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Request not found")
  }

  res.json({ return_request: request })
}
