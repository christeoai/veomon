import { Metadata } from "next"

import ConfirmErasureForm from "@modules/account/components/confirm-erasure-form"

export const metadata: Metadata = {
  title: "Delete your account",
  description: "Confirm the deletion of your account and personal data.",
  robots: { index: false, follow: false },
}

// The token arrives in the query string from the deletion email. It is capped
// before it reaches the form; the backend validates it.
const getToken = (token?: string | string[]) =>
  (Array.isArray(token) ? token[0] : token)?.trim().slice(0, 512) ?? ""

export default async function DeleteAccountPage(props: {
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const token = getToken((await props.searchParams).token)

  return (
    <div className="w-full flex justify-center px-8 py-12">
      <ConfirmErasureForm token={token} />
    </div>
  )
}
