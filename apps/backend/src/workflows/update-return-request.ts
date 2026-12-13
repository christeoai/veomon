import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import { RETURN_REQUEST_MODULE } from "../modules/return-request"
import { ReturnRequestStatus } from "../modules/return-request/models/return-request"

export type UpdateReturnRequestInput = {
  id: string
  status: ReturnRequestStatus
  admin_note?: string | null
}

const RESOLVED_STATUSES: string[] = [
  ReturnRequestStatus.REJECTED,
  ReturnRequestStatus.COMPLETED,
  ReturnRequestStatus.CANCELED,
]

const updateReturnRequestStep = createStep(
  "update-return-request",
  async (input: UpdateReturnRequestInput, { container }) => {
    const service = container.resolve(RETURN_REQUEST_MODULE) as {
      retrieveReturnRequest: (id: string) => Promise<Record<string, unknown>>
      updateReturnRequests: (
        data: Record<string, unknown>
      ) => Promise<Record<string, unknown>>
    }

    const existing = await service
      .retrieveReturnRequest(input.id)
      .catch(() => null)

    if (!existing) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Request not found")
    }

    const updated = await service.updateReturnRequests({
      id: input.id,
      status: input.status,
      ...(input.admin_note !== undefined
        ? { admin_note: input.admin_note || null }
        : {}),
      resolved_at: RESOLVED_STATUSES.includes(input.status)
        ? new Date()
        : null,
    })

    return new StepResponse(updated, {
      id: input.id,
      status: existing.status as string,
      admin_note: (existing.admin_note as string | null) ?? null,
      resolved_at: (existing.resolved_at as Date | null) ?? null,
    })
  },
  async (
    previous:
      | {
          id: string
          status: string
          admin_note: string | null
          resolved_at: Date | null
        }
      | undefined,
    { container }
  ) => {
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
      status: previous.status,
      admin_note: previous.admin_note,
      resolved_at: previous.resolved_at,
    })
  }
)

export const updateReturnRequestWorkflow = createWorkflow(
  "update-return-request",
  (input: UpdateReturnRequestInput) => {
    const updated = updateReturnRequestStep(input)

    return new WorkflowResponse(updated)
  }
)
