import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { RETURN_REQUEST_MODULE } from "../../../modules/return-request"

type ReturnRequestService = {
  listAndCountReturnRequests: (
    filters: Record<string, unknown>,
    config: Record<string, unknown>
  ) => Promise<[Record<string, unknown>[], number]>
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const service = req.scope.resolve<ReturnRequestService>(
    RETURN_REQUEST_MODULE
  )
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const limit = Math.min(Number(req.query.limit) || 50, 200)
  const offset = Math.max(Number(req.query.offset) || 0, 0)
  const filters: Record<string, unknown> = {}

  if (typeof req.query.status === "string" && req.query.status) {
    filters.status = req.query.status
  }

  if (typeof req.query.order_id === "string" && req.query.order_id) {
    filters.order_id = req.query.order_id
  }

  const [returnRequests, count] = await service.listAndCountReturnRequests(
    filters,
    { take: limit, skip: offset, order: { created_at: "DESC" } }
  )

  // The admin list shows the human-readable order number, so resolve the
  // display ids in one query instead of one per row.
  const orderIds = [
    ...new Set(
      returnRequests
        .map((request) => request.order_id)
        .filter((id): id is string => typeof id === "string")
    ),
  ]

  const displayIds = new Map<string, string | number>()

  if (orderIds.length) {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "display_id"],
      filters: { id: orderIds },
    })

    for (const order of orders as unknown as {
      id: string
      display_id?: string | number | null
    }[]) {
      if (order.display_id) {
        displayIds.set(order.id, order.display_id)
      }
    }
  }

  res.json({
    return_requests: returnRequests.map((request) => ({
      ...request,
      order_display_id:
        typeof request.order_id === "string"
          ? displayIds.get(request.order_id) ?? null
          : null,
    })),
    count,
    offset,
    limit,
  })
}
