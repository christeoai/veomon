import { getOrderDetailWorkflow } from "@medusajs/core-flows"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import { RETURN_REQUEST_MODULE } from "../modules/return-request"
import {
  ReturnRequestStatus,
  ReturnRequestType,
} from "../modules/return-request/models/return-request"
import {
  RETURN_REQUEST_CREATED_EVENT,
  type ReturnRequestCreatedEvent,
} from "../lib/return-request-events"

export type CreateReturnRequestInput = {
  order_id: string
  customer_id: string
  type: ReturnRequestType
  reason: string
  note?: string | null
  items: { item_id: string; quantity: number }[]
}

type OrderItemRow = {
  id: string
  title?: string | null
  variant_title?: string | null
  quantity?: number | null
  detail?: {
    delivered_quantity?: number | null
    returned_quantity?: number | null
  } | null
}

type OrderRow = {
  id: string
  display_id?: number | null
  email?: string | null
  customer_id?: string | null
  status?: string | null
  fulfillment_status?: string | null
  created_at?: string | Date | null
  items?: OrderItemRow[] | null
}

type ValidatedReturnRequest = {
  order_id: string
  order_display_id: number | null
  customer_id: string
  email: string | null
  type: ReturnRequestType
  reason: string
  note: string | null
  items: {
    item_id: string
    title: string
    variant_title: string | null
    quantity: number
  }[]
}

const OPEN_STATUSES = [
  ReturnRequestStatus.REQUESTED,
  ReturnRequestStatus.APPROVED,
  ReturnRequestStatus.RECEIVED,
]

// Only delivered orders can be returned. "partially_delivered" is included so a
// split shipment can be handled line by line; the per-line delivered quantity
// below still caps what the customer may ask for.
const RETURNABLE_FULFILLMENT_STATUSES = ["delivered", "partially_delivered"]

function returnWindowDays(): number {
  const configured = Number(process.env.RETURN_WINDOW_DAYS)
  return Number.isFinite(configured) && configured > 0 ? configured : 30
}

const validateReturnRequestStep = createStep(
  "validate-return-request",
  async (input: CreateReturnRequestInput, { container }) => {
    const service = container.resolve(RETURN_REQUEST_MODULE) as unknown as {
      listReturnRequests: (
        filters: Record<string, unknown>
      ) => Promise<{ items?: { item_id?: string; quantity?: number }[] }[]>
    }

    // `fulfillment_status` is an aggregate that the order module does not
    // store, so read the order through the official detail workflow (the same
    // one the admin and store APIs use) instead of a raw query graph call.
    let order: OrderRow | undefined

    try {
      const { result } = await getOrderDetailWorkflow(container).run({
        input: {
          order_id: input.order_id,
          fields: [
            "id",
            "display_id",
            "email",
            "customer_id",
            "status",
            "created_at",
            "items.id",
            "items.title",
            "items.variant_title",
            "items.quantity",
            "items.detail.delivered_quantity",
            "items.detail.returned_quantity",
          ],
          filters: { is_draft_order: false },
        },
      })

      order = result as unknown as OrderRow
    } catch {
      order = undefined
    }

    // A missing order and someone else's order answer the same way, so the
    // route cannot be used to probe which order ids exist.
    if (!order || order.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
    }

    if (order.status === "canceled") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This order was canceled, so it cannot be returned."
      )
    }

    if (
      !order.fulfillment_status ||
      !RETURNABLE_FULFILLMENT_STATUSES.includes(order.fulfillment_status)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "You can request a return or exchange after the order is delivered."
      )
    }

    const createdAt = order.created_at ? new Date(order.created_at) : null
    const windowDays = returnWindowDays()

    if (
      createdAt &&
      Date.now() - createdAt.getTime() > windowDays * 24 * 60 * 60 * 1000
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `The return window for this order has closed. Orders can be returned within ${windowDays} days.`
      )
    }

    const orderItems = order.items ?? []
    const openRequests = await service.listReturnRequests({
      order_id: order.id,
      status: OPEN_STATUSES,
    })

    // Quantities already asked for in an open request still count, so two
    // requests cannot return the same unit twice.
    const alreadyRequested = new Map<string, number>()
    for (const request of openRequests) {
      for (const item of request.items ?? []) {
        if (!item.item_id) {
          continue
        }
        alreadyRequested.set(
          item.item_id,
          (alreadyRequested.get(item.item_id) ?? 0) + (item.quantity ?? 0)
        )
      }
    }

    const seen = new Set<string>()
    const snapshot: ValidatedReturnRequest["items"] = []

    for (const requested of input.items) {
      if (seen.has(requested.item_id)) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Each item can appear only once in a request."
        )
      }
      seen.add(requested.item_id)

      const orderItem = orderItems.find((item) => item.id === requested.item_id)

      if (!orderItem) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "One of the selected items is not part of this order."
        )
      }

      const delivered = orderItem.detail?.delivered_quantity ?? 0
      const returned = orderItem.detail?.returned_quantity ?? 0
      const available =
        Math.max(0, delivered - returned) -
        (alreadyRequested.get(orderItem.id) ?? 0)

      if (requested.quantity > available) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `You can request at most ${Math.max(0, available)} of "${orderItem.title ?? "this item"}".`
        )
      }

      snapshot.push({
        item_id: orderItem.id,
        title: orderItem.title ?? "Item",
        variant_title: orderItem.variant_title ?? null,
        quantity: requested.quantity,
      })
    }

    return new StepResponse<ValidatedReturnRequest>({
      order_id: order.id,
      order_display_id: order.display_id ?? null,
      customer_id: input.customer_id,
      email: order.email ?? null,
      type: input.type,
      reason: input.reason,
      note: input.note ?? null,
      items: snapshot,
    })
  }
)

const createReturnRequestStep = createStep(
  "create-return-request",
  async (input: ValidatedReturnRequest, { container }) => {
    const service = container.resolve(RETURN_REQUEST_MODULE) as {
      createReturnRequests: (data: Record<string, unknown>) => Promise<{
        id: string
      }>
    }

    const created = await service.createReturnRequests({
      order_id: input.order_id,
      customer_id: input.customer_id,
      email: input.email,
      type: input.type,
      reason: input.reason,
      note: input.note,
      status: ReturnRequestStatus.REQUESTED,
      items: input.items,
    })

    return new StepResponse(created, created.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }

    const service = container.resolve(RETURN_REQUEST_MODULE) as {
      deleteReturnRequests: (id: string) => Promise<void>
    }

    await service.deleteReturnRequests(id)
  }
)

const emitReturnRequestCreatedStep = createStep(
  "emit-return-request-created",
  async (input: ReturnRequestCreatedEvent, { container }) => {
    const eventBus = container.resolve(Modules.EVENT_BUS) as {
      emit: (event: {
        name: string
        data: Record<string, unknown>
      }) => Promise<void>
    }

    await eventBus.emit({
      name: RETURN_REQUEST_CREATED_EVENT,
      data: input as unknown as Record<string, unknown>,
    })

    return new StepResponse(void 0)
  }
)

export const createReturnRequestWorkflow = createWorkflow(
  "create-return-request",
  (input: CreateReturnRequestInput) => {
    const validated = validateReturnRequestStep(input)
    const created = createReturnRequestStep(validated)
    const eventData = transform({ created, validated }, (data) => {
      const request = data.created as { id: string }

      return {
        return_request_id: request.id,
        order_id: data.validated.order_id,
        order_display_id: data.validated.order_display_id,
        customer_email: data.validated.email,
        type: data.validated.type,
        reason: data.validated.reason,
        note: data.validated.note,
        items: data.validated.items.map((item) => ({
          title: item.title,
          variant_title: item.variant_title,
          quantity: item.quantity,
        })),
      }
    })

    emitReturnRequestCreatedStep(eventData)

    return new WorkflowResponse(created)
  }
)
