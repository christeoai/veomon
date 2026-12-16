import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { CUSTOMER_ERASURE_MODULE } from "../../../../../modules/customer-erasure"
import { ErasureRequestStatus } from "../../../../../modules/customer-erasure/models/erasure-request"
import { hashErasureToken } from "../../../../../lib/erasure-token"
import { eraseCustomerDataWorkflow } from "../../../../../workflows/erase-customer-data"

type ErasureRequestService = {
  listErasureRequests: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<{ id: string }[]>
}

// The token is the credential, so this route needs no session: the link is
// opened from an email and works on any device. A missing, unknown, used or
// expired token all answer the same way.
export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = (req.body ?? {}) as { token?: unknown }
  const token = typeof body.token === "string" ? body.token.trim() : ""

  if (!token || token.length > 512) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "This deletion link is invalid or has expired."
    )
  }

  const service = req.scope.resolve<ErasureRequestService>(
    CUSTOMER_ERASURE_MODULE
  )
  const requests = await service.listErasureRequests(
    {
      token_hash: hashErasureToken(token),
      status: ErasureRequestStatus.PENDING,
    },
    { take: 1 }
  )

  const request = requests[0]

  if (!request) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "This deletion link is invalid or has expired."
    )
  }

  // The workflow re-checks the status and the expiry in the same transaction
  // that deletes, so a link cannot be spent twice by two parallel calls.
  await eraseCustomerDataWorkflow(req.scope).run({
    input: { erasure_request_id: request.id },
  })

  res.json({ deleted: true })
}
