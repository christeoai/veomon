import { Metadata } from "next"

import { retrieveCustomer } from "@lib/data/customer"
import LoginTemplate from "@modules/account/templates/login-template"

export async function generateMetadata(): Promise<Metadata> {
  // `@login` is a parallel route slot. Next.js merges the metadata of every
  // rendered segment, including a slot the layout does not show, so a static
  // title here overrode the account page titles for signed-in customers too.
  // Claim the sign-in title only when the visitor is really signed out.
  const customer = await retrieveCustomer().catch(() => null)

  if (customer) {
    return {}
  }

  return {
    title: "Sign in",
    description: "Sign in to your Medusa Store account.",
  }
}

export default function Login() {
  return <LoginTemplate />
}
