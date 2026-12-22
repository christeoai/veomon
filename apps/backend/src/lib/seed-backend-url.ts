import { MedusaError } from "@medusajs/framework/utils"

/**
 * The public backend address that seed scripts write into image URLs.
 *
 * There is no localhost fallback on purpose: a seed that runs on a deployed
 * backend would store URLs that only resolve on a developer machine, and every
 * seeded product image would be broken for customers. Failing here is the
 * cheaper outcome.
 */
export function seedBackendUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.MEDUSA_BACKEND_URL?.trim()

  if (!url) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "MEDUSA_BACKEND_URL is not set. Seed scripts write this address into image URLs, so set it to the backend address that customers use (for example https://api.example.com) before you seed."
    )
  }

  return url.replace(/\/+$/, "")
}
