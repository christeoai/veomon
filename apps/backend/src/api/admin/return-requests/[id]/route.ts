import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { ReturnRequestStatus } from "../../../../modules/return-request/models/return-request"
import { updateReturnRequestWorkflow } from "../../../../workflows/update-return-request"

const STATUSES = Object.values(ReturnRequestStatus)

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = (req.body ?? {}) as Record<string, unknown>
  const status = typeof body.status === "string" ? body.status : ""
  const adminNote =
    typeof body.admin_note === "string" ? body.admin_note.trim() : undefined

  if (!STATUSES.includes(status as ReturnRequestStatus)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Status must be one of: ${STATUSES.join(", ")}.`
    )
  }

  if (adminNote !== undefined && adminNote.length > 1000) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Keep the note under 1000 characters."
    )
  }

  const { result } = await updateReturnRequestWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      status: status as ReturnRequestStatus,
      admin_note: adminNote,
    },
  })

  res.json({ return_request: result })
}
