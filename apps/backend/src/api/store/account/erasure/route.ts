import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { requestCustomerErasureWorkflow } from "../../../../workflows/request-customer-erasure"

/**
 * Starts an account deletion. Nothing is deleted here: the customer gets a
 * one-time link by email and must open it to confirm.
 *
 * The customer is taken from the session, never from the body, so a caller can
 * only request the deletion of their own account.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const customerId = req.auth_context?.actor_id

  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Unauthorized")
  }

  const { result } = await requestCustomerErasureWorkflow(req.scope).run({
    input: { customer_id: customerId },
  })

  res.status(202).json({
    erasure_request: {
      id: result.id,
      email_sent: result.email_sent,
    },
  })
}
