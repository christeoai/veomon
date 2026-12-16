"use client"

import {
  requestAccountErasure,
  type ErasureRequestState,
} from "@lib/data/erasure"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { useActionState, useState } from "react"

const DeleteAccountForm = () => {
  const [open, setOpen] = useState(false)
  const [message, formAction] = useActionState<ErasureRequestState, FormData>(
    requestAccountErasure,
    null
  )

  if (message?.state === "success") {
    return (
      <p
        className="text-base-regular"
        role="status"
        aria-live="polite"
        data-testid="delete-account-email-sent"
      >
        {message.emailSent
          ? "Check your inbox. We sent a link that deletes your account when you open it. The link works once and expires in 30 minutes."
          : "We created your deletion request but could not send the email. Contact us through the contact page."}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-y-4">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-11 self-start border border-red-300 text-red-700 rounded-rounded px-4 py-2 text-small-semi hover:bg-red-50"
          data-testid="delete-account-button"
        >
          Delete my account
        </button>
      ) : (
        <div className="border border-red-300 rounded-rounded p-4 flex flex-col gap-y-4">
          <p className="text-base-regular">
            We delete your name, email, phone, saved addresses, sign-in details,
            open carts and return requests. Your past orders stay, because
            accounting law requires them, but your name, email, address and
            phone are removed from them.
          </p>
          <p className="text-base-regular">
            This cannot be undone. We send a link to your email first, and
            nothing is deleted until you open it.
          </p>
          <form action={formAction} className="flex flex-col gap-y-3">
            <SubmitButton
              className="w-full small:w-auto small:self-start bg-red-600 hover:bg-red-700"
              data-testid="delete-account-request-submit"
            >
              Email me the deletion link
            </SubmitButton>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="self-start text-small-regular underline"
              data-testid="delete-account-cancel"
            >
              Keep my account
            </button>
          </form>
          <ErrorMessage
            error={message?.state === "error" ? message.error : null}
            data-testid="delete-account-error"
          />
        </div>
      )}
    </div>
  )
}

export default DeleteAccountForm
