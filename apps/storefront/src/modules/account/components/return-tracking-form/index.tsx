"use client"

import {
  submitReturnTracking,
  type ReturnTrackingState,
} from "@lib/data/returns"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { useActionState, useState } from "react"

const ReturnTrackingForm = ({
  requestId,
  initialTrackingNumber,
  initialTrackingUrl,
}: {
  requestId: string
  initialTrackingNumber: string | null
  initialTrackingUrl: string | null
}) => {
  const [message, formAction] = useActionState<ReturnTrackingState, FormData>(
    submitReturnTracking,
    null
  )
  const [trackingNumber, setTrackingNumber] = useState(
    initialTrackingNumber ?? ""
  )
  const [trackingUrl, setTrackingUrl] = useState(initialTrackingUrl ?? "")

  const saved =
    message?.state === "success" &&
    message.tracking_number === trackingNumber &&
    (message.tracking_url ?? "") === trackingUrl

  return (
    <div className="flex flex-col gap-y-2">
      <p className="text-small-regular text-ui-fg-subtle">
        {initialTrackingNumber
          ? "Update your tracking number and link while the return is awaiting arrival."
          : "After sending your return, enter its tracking number and, if you have one, the carrier's tracking link."}
      </p>
      <form action={formAction} className="flex flex-col gap-y-2">
        <input type="hidden" name="request_id" value={requestId} />
        <label className="sr-only" htmlFor={`tracking-number-${requestId}`}>
          Return tracking number
        </label>
        <input
          id={`tracking-number-${requestId}`}
          name="tracking_number"
          type="text"
          autoComplete="off"
          required
          maxLength={100}
          value={trackingNumber}
          onChange={(event) => setTrackingNumber(event.target.value)}
          placeholder="Return tracking number"
          className="min-h-11 w-full border border-ui-border-base rounded-rounded px-4 py-2"
          data-testid="return-tracking-number"
        />
        <label className="sr-only" htmlFor={`tracking-url-${requestId}`}>
          Return tracking link (optional)
        </label>
        <input
          id={`tracking-url-${requestId}`}
          name="tracking_url"
          type="url"
          inputMode="url"
          autoComplete="off"
          maxLength={500}
          value={trackingUrl}
          onChange={(event) => setTrackingUrl(event.target.value)}
          placeholder="Return tracking link (optional)"
          className="min-h-11 w-full border border-ui-border-base rounded-rounded px-4 py-2"
          data-testid="return-tracking-url"
        />
        <SubmitButton
          className="w-full small:w-auto small:self-start"
          data-testid="return-tracking-submit"
        >
          Save tracking details
        </SubmitButton>
      </form>
      <ErrorMessage
        error={message?.state === "error" ? message.error : null}
        data-testid="return-tracking-error"
      />
      {saved && (
        <p
          className="text-small-regular text-ui-fg-base"
          role="status"
          aria-live="polite"
          data-testid="return-tracking-success"
        >
          Tracking details saved.
        </p>
      )}
    </div>
  )
}

export default ReturnTrackingForm
