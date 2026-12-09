"use client"

import {
  DigitalDownloadsProvider as PluginDownloadsProvider,
  createDigitalDownloadsFetchClient,
} from "@makecrypto/medusa-plugin-digital-downloads/storefront"
import { useMemo, type PropsWithChildren } from "react"

const STOREFRONT_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:8000"

// The client calls the storefront's own BFF, which adds the HttpOnly customer
// JWT server-side. `identityKey` must change when the signed-in customer does.
// Guest trees use `mode="guest"` so the BFF forwards no customer session: the
// guest capability and order email in the POST body are the only credentials.
export default function DigitalDownloadsProvider({
  children,
  identityKey,
  mode = "customer",
}: PropsWithChildren<{
  identityKey?: string
  mode?: "customer" | "guest"
}>) {
  const client = useMemo(
    () =>
      createDigitalDownloadsFetchClient({
        baseUrl: STOREFRONT_URL,
        pathPrefix: "/api/digital-downloads",
        headers: mode === "guest" ? { "x-digital-guest": "1" } : undefined,
      }),
    [mode]
  )

  return (
    <PluginDownloadsProvider client={client} identityKey={identityKey}>
      {children}
    </PluginDownloadsProvider>
  )
}
