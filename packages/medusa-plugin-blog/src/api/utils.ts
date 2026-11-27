import type { z } from "@medusajs/framework/zod"
import { MedusaError } from "@medusajs/framework/utils"

export const parseBody = <T extends z.ZodTypeAny>(
  schema: T,
  body: unknown
): z.infer<T> => {
  const result = schema.safeParse(body ?? {})

  if (!result.success) {
    const message = result.error.issues
      .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
      .join("; ")

    throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
  }

  return result.data
}

export const parsePagination = (query: Record<string, unknown>) => {
  const take = Math.min(Math.max(Number(query.limit) || 20, 1), 100)
  const skip = Math.max(Number(query.offset) || 0, 0)

  return { take, skip }
}
