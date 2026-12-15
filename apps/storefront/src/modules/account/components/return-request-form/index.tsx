"use client"

import {
  createReturnRequest,
  type ReturnableItem,
  type ReturnableOrder,
  type ReturnRequestState,
} from "@lib/data/returns"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState, useState } from "react"

const REASONS = [
  "Wrong size or fit",
  "Damaged or defective",
  "Not as described",
  "Changed my mind",
  "Received the wrong item",
  "Other",
]

const availableQuantity = (item: ReturnableItem) => {
  const delivered = item.detail?.delivered_quantity ?? item.quantity ?? 0
  const returned = item.detail?.returned_quantity ?? 0
  const pending = item.pending_quantity ?? 0
  return Math.max(0, delivered - returned - pending)
}

const ReturnRequestForm = ({
  orders,
  initialOrderId,
}: {
  orders: ReturnableOrder[]
  initialOrderId?: string
}) => {
  const [message, formAction] = useActionState<ReturnRequestState, FormData>(
    createReturnRequest,
    null
  )
  const [orderId, setOrderId] = useState(
    initialOrderId && orders.some((order) => order.id === initialOrderId)
      ? initialOrderId
      : orders[0]?.id ?? ""
  )
  const [selected, setSelected] = useState<Record<string, boolean>>({})

  const order = orders.find((entry) => entry.id === orderId)
  const items = (order?.items ?? []).filter(
    (item) => availableQuantity(item) > 0
  )

  if (message?.state === "success") {
    return (
      <div
        className="max-w-lg w-full flex flex-col gap-y-4"
        data-testid="return-request-success"
      >
        <h1 className="text-2xl-semi">Request sent</h1>
        <p className="text-base-regular text-ui-fg-base">
          We received your request. Our team will review it and contact you by
          email with the next steps.
        </p>
        <LocalizedClientLink href="/account/returns" className="underline">
          Back to your requests
        </LocalizedClientLink>
      </div>
    )
  }

  if (!orders.length) {
    return (
      <div className="max-w-lg w-full flex flex-col gap-y-4">
        <h1 className="text-2xl-semi">Returns and exchanges</h1>
        <p className="text-base-regular text-ui-fg-base">
          You can request a return or exchange after an order is delivered.
        </p>
        <LocalizedClientLink href="/account/orders" className="underline">
          View your orders
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="max-w-2xl w-full" data-testid="return-request-form">
      <h1 className="text-2xl-semi mb-2">Returns and exchanges</h1>
      <p className="text-base-regular text-ui-fg-base mb-8">
        Choose the order and the items you want to send back. We will review the
        request and reply by email.
      </p>

      <form action={formAction} className="flex flex-col gap-y-6">
        <div className="flex flex-col gap-y-2">
          <label className="text-small-semi" htmlFor="order_id">
            Order
          </label>
          <select
            id="order_id"
            name="order_id"
            value={orderId}
            onChange={(event) => {
              setOrderId(event.target.value)
              setSelected({})
            }}
            className="border border-ui-border-base rounded-rounded px-4 py-2 bg-white"
            data-testid="return-order-select"
          >
            {orders.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.display_id ? `#${entry.display_id}` : entry.id} —{" "}
                {entry.created_at
                  ? new Intl.DateTimeFormat("en-GB", {
                      timeZone: "UTC",
                    }).format(new Date(entry.created_at))
                  : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-y-3">
          <span className="text-small-semi">Items</span>
          {items.length === 0 && (
            <p className="text-small-regular text-ui-fg-subtle">
              This order has no items left to return.
            </p>
          )}
          {items.map((item) => {
            const available = availableQuantity(item)
            const checked = Boolean(selected[item.id])

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 border border-ui-border-base rounded-rounded p-3"
              >
                <label className="flex items-center gap-x-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) =>
                      setSelected((current) => ({
                        ...current,
                        [item.id]: event.target.checked,
                      }))
                    }
                    data-testid={`return-item-${item.id}`}
                  />
                  <span className="flex flex-col">
                    <span className="text-small-regular">
                      {item.title}
                      {item.variant_title ? ` (${item.variant_title})` : ""}
                    </span>
                    <span className="text-small-regular text-ui-fg-subtle">
                      {available} available to return
                    </span>
                  </span>
                </label>
                {checked && (
                  <input
                    type="number"
                    name={`quantity_${item.id}`}
                    min={1}
                    max={available}
                    defaultValue={1}
                    className="w-20 border border-ui-border-base rounded-rounded px-2 py-1"
                    aria-label={`Quantity for ${item.title}`}
                  />
                )}
              </div>
            )
          })}
        </div>

        <fieldset className="flex flex-col gap-y-2">
          <legend className="text-small-semi mb-2">Request type</legend>
          <label className="flex items-center gap-x-2 text-small-regular">
            <input type="radio" name="type" value="return" defaultChecked />
            Refund
          </label>
          <label className="flex items-center gap-x-2 text-small-regular">
            <input type="radio" name="type" value="exchange" />
            Exchange
          </label>
        </fieldset>

        <div className="flex flex-col gap-y-2">
          <label className="text-small-semi" htmlFor="reason">
            Reason
          </label>
          <select
            id="reason"
            name="reason"
            className="border border-ui-border-base rounded-rounded px-4 py-2 bg-white"
            data-testid="return-reason-select"
          >
            {REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {reason}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-y-2">
          <label className="text-small-semi" htmlFor="note">
            Note (optional)
          </label>
          <textarea
            id="note"
            name="note"
            rows={3}
            maxLength={1000}
            placeholder="For an exchange, tell us which item or size you want."
            className="border border-ui-border-base rounded-rounded px-4 py-2"
            data-testid="return-note-input"
          />
        </div>

        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="return-request-error"
        />

        <div className="flex items-center gap-x-4">
          <SubmitButton className="w-full small:w-auto" data-testid="return-request-submit">
            Send request
          </SubmitButton>
          <LocalizedClientLink
            href="/account/returns"
            className="text-small-regular underline"
          >
            Cancel
          </LocalizedClientLink>
        </div>
      </form>
    </div>
  )
}

export default ReturnRequestForm
