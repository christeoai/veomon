/**
 * Event emitted after a customer submits a return or exchange request. The
 * merchant notification subscriber listens to it, so the create workflow never
 * depends on SMTP being reachable.
 */
export const RETURN_REQUEST_CREATED_EVENT = "return-request.created"

export type ReturnRequestCreatedItem = {
  title: string
  variant_title: string | null
  quantity: number
}

export type ReturnRequestCreatedEvent = {
  return_request_id: string
  order_id: string
  order_display_id: number | null
  customer_email: string | null
  type: "return" | "exchange"
  reason: string
  note: string | null
  items: ReturnRequestCreatedItem[]
}
