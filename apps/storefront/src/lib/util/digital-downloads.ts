import type { DigitalAccessGrant } from "@makecrypto/medusa-plugin-digital-downloads/storefront"

// Exchanges a short-lived content grant for a path-scoped HttpOnly cookie, then
// opens the BFF content URL. The token never reaches the media URL, so native
// browser downloads and audio/video byte ranges keep working.
export async function openProtectedContent(
  grant: DigitalAccessGrant
): Promise<void> {
  const response = await fetch("/api/digital-downloads/grant-cookie", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token: grant.token,
      asset_id: grant.asset_id,
      expires_at: grant.expires_at,
    }),
  })

  if (!response.ok) {
    throw new Error("Unable to prepare protected content.")
  }

  const { url } = (await response.json()) as { url: string }
  window.location.assign(url)
}
