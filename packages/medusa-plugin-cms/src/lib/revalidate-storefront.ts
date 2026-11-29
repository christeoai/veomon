const REVALIDATE_TIMEOUT_MS = 2000

/**
 * Purges the storefront's tagged reads after a settings change. The storefront
 * also revalidates on its own, so a missing configuration or an unreachable
 * storefront must never fail the save.
 */
export const revalidateStorefront = async (tags: string[]): Promise<void> => {
  const baseUrl = process.env.STOREFRONT_URL
  const secret = process.env.STOREFRONT_REVALIDATE_SECRET

  if (!baseUrl || !secret) {
    return
  }

  try {
    await fetch(`${baseUrl.replace(/\/+$/, "")}/api/revalidate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
    })
  } catch {}
}
