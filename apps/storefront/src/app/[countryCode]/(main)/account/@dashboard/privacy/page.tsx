import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import DeleteAccountForm from "@modules/account/components/delete-account-form"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Privacy and data",
  description: "Control the personal data we hold about you.",
}

export default async function PrivacySettingsPage() {
  const customer = await retrieveCustomer()

  if (!customer) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="privacy-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="text-2xl-semi">Privacy and data</h1>
        <p className="text-base-regular">
          Here you can delete your account and the personal data we hold about
          you. Read the{" "}
          <LocalizedClientLink href="/privacy" className="underline">
            privacy policy
          </LocalizedClientLink>{" "}
          for what we collect, why, and how long we keep it.
        </p>
      </div>
      <div className="flex flex-col gap-y-8">
        <div className="flex flex-col gap-y-2">
          <h2 className="text-large-semi">Delete my account</h2>
          <p className="text-base-regular">
            We remove your profile, sign-in details, saved addresses, open carts
            and return requests. Past orders stay, because accounting law
            requires them, but we remove your name, email, address and phone
            from them.
          </p>
        </div>
        <DeleteAccountForm />
      </div>
    </div>
  )
}
