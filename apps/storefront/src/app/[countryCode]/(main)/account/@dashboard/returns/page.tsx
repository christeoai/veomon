import { listReturnRequests } from "@lib/data/returns"
import ReturnTrackingForm from "@modules/account/components/return-tracking-form"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Returns and exchanges",
  description: "Your return and exchange requests.",
}

const STATUS_LABELS: Record<string, string> = {
  requested: "Waiting for review",
  approved: "Approved",
  received: "Item received",
  completed: "Completed",
  rejected: "Declined",
  canceled: "Canceled",
}

const STATUS_STYLES: Record<string, string> = {
  requested: "bg-orange-100 text-orange-800",
  approved: "bg-green-100 text-green-800",
  received: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  canceled: "bg-gray-100 text-gray-700",
}

export default async function ReturnsPage() {
  const result = await listReturnRequests()

  // The account layout already renders the sign-in page when the session is
  // gone, but its customer lookup can be served from the data cache while this
  // list is fetched fresh. Send the customer to that same sign-in flow instead
  // of showing an empty list as if they had no requests.
  if (result.state === "signed-out") {
    redirect("/account")
  }

  const requests = result.requests

  return (
    <div className="w-full" data-testid="returns-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4 small:flex-row small:items-center small:justify-between">
        <div className="flex flex-col gap-y-2">
          <h1 className="text-2xl-semi">Returns and exchanges</h1>
          <p className="text-base-regular">
            Ask to send an item back or exchange it. We review every request and
            reply by email.
          </p>
        </div>
        <LocalizedClientLink
          href="/account/returns/new"
          className="bg-ui-bg-base border border-ui-border-base rounded-rounded px-4 py-2 text-small-semi hover:bg-ui-bg-subtle"
          data-testid="new-return-request-link"
        >
          New request
        </LocalizedClientLink>
      </div>

      {requests.length === 0 ? (
        <p className="text-base-regular text-ui-fg-subtle">
          You have no return or exchange requests yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-y-4">
          {requests.map((request) => (
            <li
              key={request.id}
              className="border border-ui-border-base rounded-rounded p-4 flex flex-col gap-y-3"
              data-testid="return-request-card"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-small-semi">
                    {request.type === "exchange" ? "Exchange" : "Return"} ·{" "}
                    {new Date(request.created_at).toLocaleDateString()}
                  </span>
                  <span className="text-small-regular text-ui-fg-subtle">
                    {request.reason}
                  </span>
                </div>
                <span
                  className={`text-small-semi px-2 py-1 rounded-rounded ${
                    STATUS_STYLES[request.status] ??
                    "bg-gray-100 text-gray-700"
                  }`}
                >
                  {STATUS_LABELS[request.status] ?? request.status}
                </span>
              </div>

              <ul className="text-small-regular text-ui-fg-subtle">
                {request.items.map((item) => (
                  <li key={item.item_id}>
                    {item.quantity} x {item.title}
                    {item.variant_title ? ` (${item.variant_title})` : ""}
                  </li>
                ))}
              </ul>

              {request.note && (
                <p className="text-small-regular text-ui-fg-subtle">
                  Your note: {request.note}
                </p>
              )}

              {request.admin_note && (
                <p className="text-small-regular">
                  From the store: {request.admin_note}
                </p>
              )}

              {request.status === "approved" ? (
                <ReturnTrackingForm
                  requestId={request.id}
                  initialTrackingNumber={request.tracking_number}
                  initialTrackingUrl={request.tracking_url}
                />
              ) : (
                request.tracking_number && (
                  <p
                    className="text-small-regular text-ui-fg-subtle"
                    data-testid="return-tracking-display"
                  >
                    Return tracking number: {request.tracking_number}
                    {request.tracking_url && (
                      <>
                        {" · "}
                        <a
                          href={request.tracking_url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="underline hover:text-ui-fg-base"
                        >
                          Tracking link
                        </a>
                      </>
                    )}
                  </p>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
