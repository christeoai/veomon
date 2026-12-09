import GuestDigitalLibrary from "@modules/account/components/guest-digital-library"
import { Metadata } from "next"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Digital access",
  description: "Recover your downloads and licenses with your order email.",
  robots: { index: false, follow: false },
}

export default function DigitalAccessPage() {
  return (
    <div
      className="content-container py-12 small:py-20 flex flex-col gap-y-10"
      data-testid="digital-access"
    >
      <div className="flex flex-col gap-y-4 max-w-2xl">
        <h1 className="txt-compact-xlarge-plus">Access your digital purchase</h1>
        <p className="txt-medium text-ui-fg-subtle">
          Downloads and licenses bought as a guest stay available from your
          order email. Confirm the address you used at checkout to see them.
        </p>
      </div>
      <GuestDigitalLibrary />
    </div>
  )
}
