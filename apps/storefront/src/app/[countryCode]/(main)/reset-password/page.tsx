import { Metadata } from "next"

import PasswordReset from "@modules/account/components/password-reset"

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Request a reset link or choose a new password.",
  robots: { index: false, follow: false },
}

// The token arrives in the query string from the reset email. It is capped
// before it reaches the form; the backend validates it.
const getToken = (token?: string | string[]) =>
  (Array.isArray(token) ? token[0] : token)?.trim().slice(0, 4096) ?? ""

export default async function ResetPasswordPage(props: {
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const token = getToken((await props.searchParams).token)

  return (
    <div className="w-full flex justify-center px-8 py-12">
      <PasswordReset token={token} />
    </div>
  )
}
