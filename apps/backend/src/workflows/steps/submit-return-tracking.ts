import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  StepResponse,
} from "@medusajs/framework/workflows-sdk"

import { RETURN_REQUEST_MODULE } from "../../modules/return-request"
import { ReturnRequestStatus } from "../../modules/return-request/models/return-request"

export type SubmitReturnTrackingInput = {
  id: string
  customer_id: string
  tracking_number: string
  tracking_url?: string | null
}

type PreviousTracking = {
  id: string
  tracking_number: string | null
  tracking_url: string | null
}

// The link is optional, but a wrong protocol makes a dead link in the admin
// list, so reject anything that is not a plain http(s) address.
const normalizeTrackingUrl = (value?: string | null): string | null => {
  const trimmed = value?.trim()

  if (!trimmed) {
    return null
  }

  if (trimmed.length > 500) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Keep the tracking link under 500 characters."
    )
  }

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Enter a tracking link that starts with http:// or https://."
    )
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Enter a tracking link that starts with http:// or https://."
    )
  }

  return url.toString()
}

const submitReturnTrackingStep = createStep(
  "submit-return-tracking",
  async (input: SubmitReturnTrackingInput, { container }) => {
    const service = container.resolve(RETURN_REQUEST_MODULE) as {
      retrieveReturnRequest: (id: string) => Promise<Record<string, unknown>>
      updateReturnRequests: (
        data: Record<string, unknown>
      ) => Promise<Record<string, unknown>>
    }

    let existing: Record<string, unknown>
    try {
      existing = await service.retrieveReturnRequest(input.id)
    } catch (error) {
      if ((error as { type?: string })?.type === "not_found") {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          "Return request not found"
        )
      }
      throw error
    }

    if (existing.customer_id !== input.customer_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Return request not found"
      )
    }

    if (existing.status !== ReturnRequestStatus.APPROVED) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "You can submit return tracking after your request is approved."
      )
    }

    const trackingNumber = input.tracking_number.trim()
    if (!trackingNumber || trackingNumber.length > 100) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Enter a tracking number of 1 to 100 characters."
      )
    }

    const trackingUrl = normalizeTrackingUrl(input.tracking_url)

    const updated = await service.updateReturnRequests({
      id: input.id,
      tracking_number: trackingNumber,
      tracking_url: trackingUrl,
    })

    return new StepResponse(updated, {
      id: input.id,
      tracking_number:
        (existing.tracking_number as string | null | undefined) ?? null,
      tracking_url:
        (existing.tracking_url as string | null | undefined) ?? null,
    })
  },
  async (previous: PreviousTracking | undefined, { container }) => {
    if (!previous) {
      return
    }

    const service = container.resolve(RETURN_REQUEST_MODULE) as {
      updateReturnRequests: (
        data: Record<string, unknown>
      ) => Promise<Record<string, unknown>>
    }

    await service.updateReturnRequests({
      id: previous.id,
      tracking_number: previous.tracking_number,
      tracking_url: previous.tracking_url,
    })
  }
)

export default submitReturnTrackingStep
