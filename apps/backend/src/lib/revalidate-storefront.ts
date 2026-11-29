const REVALIDATE_TIMEOUT_MS = 2000

/**
 * Purges tagged storefront reads after a catalogue change. Same contract as
 * packages/medusa-plugin-cms/src/lib/revalidate-storefront.ts: the storefront
 * also revalidates on its own, so a missing configuration or an unreachable
 * storefront must never fail the write that triggered it.
 */
export const revalidateStorefront = async (tags: string[]): Promise<void> => {
  const baseUrl = process.env.STOREFRONT_URL
  const secret = process.env.STOREFRONT_REVALIDATE_SECRET

  if (!baseUrl || !secret) {
    return
  }

  try {
    const response = await fetch(
      `${baseUrl.replace(/\/+$/, "")}/api/revalidate`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-revalidate-secret": secret,
        },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
      }
    )

    // The storefront answers 400 for a tag it does not know, which is the only
    // signal that a tag here no longer matches its allowlist.
    if (!response.ok) {
      console.warn(
        `[catalogue-revalidate] storefront rejected purge of ${tags.join(", ")}: ${response.status}`
      )
    }
  } catch {}
}
