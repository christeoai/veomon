"use server"

import { sdk } from "@lib/config"

import { getAuthHeaders } from "./cookies"

export type ReturnRequestItem = {
  item_id: string
  title: string
  variant_title: string | null
  quantity: number
}

export type ReturnRequest = {
  id: string
  order_id: string
  type: "return" | "exchange"
  reason: string
  note: string | null
  status: string
  items: ReturnRequestItem[]
  admin_note: string | null
  tracking_number: string | null
  tracking_url: string | null
  created_at: string
}

export type ReturnTrackingState =
  | { state: "success"; tracking_number: string; tracking_url: string | null }
  | { state: "error"; error: string }
  | null

export type ReturnableItem = {
  id: string
  title?: string | null
  variant_title?: string | null
  quantity: number
  thumbnail?: string | null
  detail?: {
    delivered_quantity?: number | null
    returned_quantity?: number | null
  } | null
  // Units already asked for in an open request (requested, approved or
  // received). The backend reserves these, so the form must not offer them.
  pending_quantity?: number
}

export type ReturnableOrder = {
  id: string
  display_id?: number | null
  created_at?: string | null
  fulfillment_status?: string | null
  currency_code?: string | null
  total?: number | null
  items?: ReturnableItem[] | null
}

export type ReturnRequestState =
  | { state: "success"; id: string }
  | { state: "error"; error: string }
  | null

// A stored token can expire or be revoked while the cookie is still there. The
// caller must tell this apart from a real, empty result so it can send the
// customer to the sign-in page instead of showing "no requests".
export type ReturnRequestsResult =
  | { state: "ok"; requests: ReturnRequest[] }
  | { state: "signed-out" }

const isUnauthorized = (error: unknown): boolean => {
  const status =
    (error as { status?: unknown })?.status ??
    (error as { statusCode?: unknown })?.statusCode

  return status === 401
}

const RETURNABLE_STATUSES = ["delivered", "partially_delivered"]
const OPEN_REQUEST_STATUSES = ["requested", "approved", "received"]

export const listReturnRequests = async (): Promise<ReturnRequestsResult> => {
  const headers = await getAuthHeaders()

  try {
    const { return_requests } = await sdk.client.fetch<{
      return_requests: ReturnRequest[]
    }>("/store/return-requests", {
      method: "GET",
      query: { limit: 50 },
      headers,
      cache: "no-store",
    })

    return { state: "ok", requests: return_requests }
  } catch (error) {
    if (isUnauthorized(error)) {
      return { state: "signed-out" }
    }

    return { state: "ok", requests: [] }
  }
}

export type ReturnableOrdersResult =
  | { state: "ok"; orders: ReturnableOrder[] }
  | { state: "signed-out" }

// Only delivered orders can be returned. The backend checks this again, so a
// stale page cannot submit an order that is still in transit.
export const listReturnableOrders =
  async (): Promise<ReturnableOrdersResult> => {
    const headers = await getAuthHeaders()

    let orders: ReturnableOrder[]
    try {
      const response = await sdk.client.fetch<{ orders: ReturnableOrder[] }>(
        "/store/orders",
        {
          method: "GET",
          query: {
            limit: 50,
            order: "-created_at",
            fields:
              // The store API silently drops `items` when only sub-fields are
              // selected, so ask for the full item object and read the return
              // counters from `items.detail`.
              "id,display_id,created_at,fulfillment_status,currency_code,total,items.*",
          },
          headers,
          cache: "no-store",
        }
      )
      orders = response.orders
    } catch (error) {
      if (isUnauthorized(error)) {
        return { state: "signed-out" }
      }

      return { state: "ok", orders: [] }
    }

    const returnable = orders.filter((order) =>
      RETURNABLE_STATUSES.includes(order.fulfillment_status ?? "")
    )

    if (!returnable.length) {
      return { state: "ok", orders: [] }
    }

    const result = await listReturnRequests()
    if (result.state === "signed-out") {
      return { state: "signed-out" }
    }

    const pending = new Map<string, number>()

    for (const request of result.requests) {
      if (!OPEN_REQUEST_STATUSES.includes(request.status)) {
        continue
      }

      for (const item of request.items ?? []) {
        pending.set(item.item_id, (pending.get(item.item_id) ?? 0) + item.quantity)
      }
    }

    return {
      state: "ok",
      orders: returnable.map((order) => ({
        ...order,
        items: (order.items ?? []).map((item) => ({
          ...item,
          pending_quantity: pending.get(item.id) ?? 0,
        })),
      })),
    }
  }

export const createReturnRequest = async (
  _currentState: ReturnRequestState,
  formData: FormData
): Promise<ReturnRequestState> => {
  const orderId = String(formData.get("order_id") ?? "").trim()
  const type = formData.get("type") === "exchange" ? "exchange" : "return"
  const reason = String(formData.get("reason") ?? "").trim()
  const note = String(formData.get("note") ?? "").trim()

  const items: { item_id: string; quantity: number }[] = []

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("quantity_")) {
      continue
    }

    const quantity = Number(value)

    if (Number.isInteger(quantity) && quantity > 0) {
      items.push({ item_id: key.slice("quantity_".length), quantity })
    }
  }

  if (!orderId) {
    return { state: "error", error: "Choose an order." }
  }

  if (!items.length) {
    return { state: "error", error: "Select at least one item." }
  }

  if (reason.length < 3) {
    return { state: "error", error: "Choose a reason for the request." }
  }

  try {
    const { return_request } = await sdk.client.fetch<{
      return_request: { id: string }
    }>("/store/return-requests", {
      method: "POST",
      body: {
        order_id: orderId,
        type,
        reason,
        note: note || undefined,
        items,
      },
      headers: await getAuthHeaders(),
    })

    return { state: "success", id: return_request.id }
  } catch (error) {
    return {
      state: "error",
      error:
        (error as Error)?.message ||
        "We could not send the request. Try again in a moment.",
    }
  }
}

export const submitReturnTracking = async (
  _currentState: ReturnTrackingState,
  formData: FormData
): Promise<ReturnTrackingState> => {
  const requestId = String(formData.get("request_id") ?? "").trim()
  const trackingNumber = String(formData.get("tracking_number") ?? "").trim()
  const trackingUrl = String(formData.get("tracking_url") ?? "").trim()

  if (!requestId) {
    return { state: "error", error: "Return request not found." }
  }

  if (!trackingNumber || trackingNumber.length > 100) {
    return {
      state: "error",
      error: "Enter a tracking number of 1 to 100 characters.",
    }
  }

  // The link is optional. The backend checks it again, so a stale page cannot
  // store a link with another protocol.
  if (trackingUrl) {
    if (trackingUrl.length > 500) {
      return {
        state: "error",
        error: "Keep the tracking link under 500 characters.",
      }
    }

    let url: URL | null = null
    try {
      url = new URL(trackingUrl)
    } catch {
      url = null
    }

    if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
      return {
        state: "error",
        error: "Enter a tracking link that starts with http:// or https://.",
      }
    }
  }

  try {
    await sdk.client.fetch(`/store/return-requests/${requestId}/tracking`, {
      method: "POST",
      body: {
        tracking_number: trackingNumber,
        tracking_url: trackingUrl || null,
      },
      headers: await getAuthHeaders(),
    })

    return {
      state: "success",
      tracking_number: trackingNumber,
      tracking_url: trackingUrl || null,
    }
  } catch (error) {
    return {
      state: "error",
      error:
        (error as Error)?.message ||
        "We could not save the tracking number. Try again in a moment.",
    }
  }
}
