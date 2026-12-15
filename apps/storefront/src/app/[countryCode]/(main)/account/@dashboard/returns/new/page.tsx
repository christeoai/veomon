import { listReturnableOrders } from "@lib/data/returns"
import ReturnRequestForm from "@modules/account/components/return-request-form"
import { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "New return or exchange",
  description: "Ask to return or exchange an item.",
}

type Props = {
  searchParams: Promise<{ order_id?: string }>
}

export default async function NewReturnRequestPage(props: Props) {
  const searchParams = await props.searchParams
  const result = await listReturnableOrders()

  // Same as the returns list: a dead session must lead to sign-in, not to an
  // empty "no orders" page.
  if (result.state === "signed-out") {
    redirect("/account")
  }

  return (
    <ReturnRequestForm
      orders={result.orders}
      initialOrderId={searchParams.order_id}
    />
  )
}
