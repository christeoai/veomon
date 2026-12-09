"use client"

import { DigitalLibrary } from "@makecrypto/medusa-plugin-digital-downloads/storefront"
import { openProtectedContent } from "@lib/util/digital-downloads"

export default function AccountDigitalLibrary({
  identityKey,
}: {
  identityKey: string
}) {
  return (
    <DigitalLibrary
      heading="Downloads & licenses"
      identityKey={identityKey}
      onGrant={openProtectedContent}
    />
  )
}
