import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { RETURN_REQUEST_MODULE } from "../../../modules/return-request"
import { ReturnRequestType } from "../../../modules/return-request/models/return-request"
import { createReturnRequestWorkflow } from "../../../workflows/create-return-request"

type ReturnRequestService = {
  listAndCountReturnRequests: (
    filters: Record<string, unknown>,
    config: Record<string, unknown>
  ) => Promise<[Record<string, unknown>[], number]>
}

const MAX_ITEMS = 50
const MAX_NOTE_LENGTH = 1000
const MAX_REASON_LENGTH = 500

function parseItems(value: unknown): { item_id: string; quantity: number }[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Select at least one item to return."
    )
  }

  if (value.length > MAX_ITEMS) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Too many items in one request."
    )
  }

  return value.map((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>
    const itemId = typeof item.item_id === "string" ? item.item_id.trim() : ""
    const quantity = Number(item.quantity)

    if (!itemId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Each selected item needs an item id."
      )
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Each quantity must be a whole number between 1 and 99."
      )
    }

    return { item_id: itemId, quantity }
  })
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const customerId = req.auth_context?.actor_id

  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Unauthorized")
  }

  const service = req.scope.resolve<ReturnRequestService>(
    RETURN_REQUEST_MODULE
  )
  const limit = Math.min(Number(req.query.limit) || 20, 100)
  const offset = Math.max(Number(req.query.offset) || 0, 0)

  const [returnRequests, count] = await service.listAndCountReturnRequests(
    { customer_id: customerId },
    { take: limit, skip: offset, order: { created_at: "DESC" } }
  )

  res.json({
    return_requests: returnRequests,
    count,
    offset,
    limit,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const customerId = req.auth_context?.actor_id

  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Unauthorized")
  }

  const body = (req.body ?? {}) as Record<string, unknown>
  const orderId = typeof body.order_id === "string" ? body.order_id.trim() : ""
  const type = body.type === ReturnRequestType.EXCHANGE
    ? ReturnRequestType.EXCHANGE
    : ReturnRequestType.RETURN
  const reason = typeof body.reason === "string" ? body.reason.trim() : ""
  const note = typeof body.note === "string" ? body.note.trim() : ""

  if (!orderId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Choose the order you want to return."
    )
  }

  if (reason.length < 3 || reason.length > MAX_REASON_LENGTH) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Choose a reason for the request."
    )
  }

  if (note.length > MAX_NOTE_LENGTH) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Keep the note under ${MAX_NOTE_LENGTH} characters.`
    )
  }

  const { result } = await createReturnRequestWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      customer_id: customerId,
      type,
      reason,
      note: note || null,
      items: parseItems(body.items),
    },
  })

  res.status(201).json({ return_request: result })
}
