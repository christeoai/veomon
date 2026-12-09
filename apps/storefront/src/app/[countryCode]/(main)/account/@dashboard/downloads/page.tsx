import { retrieveCustomer } from "@lib/data/customer"
import AccountDigitalLibrary from "@modules/account/components/digital-library"
import DigitalDownloadsProvider from "@modules/account/components/digital-downloads-provider"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Downloads",
  description: "Your digital downloads and software licenses.",
}

export default async function DownloadsPage() {
  const customer = await retrieveCustomer().catch(() => null)

  if (!customer) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-y-4" data-testid="account-downloads">
      <DigitalDownloadsProvider identityKey={customer.id}>
        <AccountDigitalLibrary identityKey={customer.id} />
      </DigitalDownloadsProvider>
    </div>
  )
}
