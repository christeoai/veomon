import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CUSTOMER_ERASURE_MODULE } from "../../../modules/customer-erasure"
import { ErasureRequestStatus } from "../../../modules/customer-erasure/models/erasure-request"

type ErasureRequestRow = {
  id: string
  customer_id: string
  status: string
  expires_at: Date | string
  completed_at: Date | string | null
  created_at: Date | string
}

type ErasureRequestService = {
  listAndCountErasureRequests: (
    filters: Record<string, unknown>,
    config: Record<string, unknown>
  ) => Promise<[ErasureRequestRow[], number]>
}

const STATUSES = Object.values(ErasureRequestStatus)

// Read-only list for the admin audit page. The confirmation token hash is
// dropped here: the page needs the status, not the secret.
export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const service = req.scope.resolve<ErasureRequestService>(
    CUSTOMER_ERASURE_MODULE
  )

  const limit = Math.min(Number(req.query.limit) || 50, 200)
  const offset = Math.max(Number(req.query.offset) || 0, 0)
  const filters: Record<string, unknown> = {}

  if (
    typeof req.query.status === "string" &&
    STATUSES.includes(req.query.status as ErasureRequestStatus)
  ) {
    filters.status = req.query.status
  }

  const [requests, count] = await service.listAndCountErasureRequests(filters, {
    take: limit,
    skip: offset,
    order: { created_at: "DESC" },
  })

  res.json({
    erasure_requests: requests.map((request) => ({
      id: request.id,
      customer_id: request.customer_id,
      status: request.status,
      created_at: request.created_at,
      expires_at: request.expires_at,
      completed_at: request.completed_at,
    })),
    count,
    offset,
    limit,
  })
}
