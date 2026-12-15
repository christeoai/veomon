import { z } from "@medusajs/framework/zod"

export const SubmitReturnTrackingSchema = z.object({
  tracking_number: z.string().trim().min(1).max(100),
  // Optional: some carriers only send a number. The step checks the protocol.
  tracking_url: z.string().trim().max(500).nullable().optional(),
})

export type SubmitReturnTrackingSchema = z.infer<
  typeof SubmitReturnTrackingSchema
>
