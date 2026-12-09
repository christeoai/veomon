"use client"

import { DigitalOrderDownloads } from "@makecrypto/medusa-plugin-digital-downloads/storefront"
import { openProtectedContent } from "@lib/util/digital-downloads"
import DigitalDownloadsProvider from "@modules/account/components/digital-downloads-provider"

type OrderDigitalDownloadsProps = {
  order: {
    id: string
    display_id?: string | number | null
  }
  /** Same non-secret customer key the account library uses. */
  identityKey: string
}

export default function OrderDigitalDownloads({
  order,
  identityKey,
}: OrderDigitalDownloadsProps) {
  return (
    <DigitalDownloadsProvider identityKey={identityKey}>
      <DigitalOrderDownloads
        identityKey={identityKey}
        orderId={order.id}
        orderDisplayId={order.display_id}
        heading="Digital downloads & licenses"
        onGrant={openProtectedContent}
      />
    </DigitalDownloadsProvider>
  )
}
