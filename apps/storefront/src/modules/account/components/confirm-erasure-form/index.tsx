"use client"

import {
  confirmAccountErasure,
  type ErasureConfirmState,
} from "@lib/data/erasure"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

const ConfirmErasureForm = ({ token }: { token: string }) => {
  const [message, formAction] = useActionState<ErasureConfirmState, FormData>(
    confirmAccountErasure,
    null
  )

  if (message?.state === "success") {
    return (
      <div className="flex flex-col gap-y-4" data-testid="erasure-complete">
        <h1 className="text-2xl-semi">Your data has been deleted</h1>
        <p className="text-base-regular">
          We removed your account and the personal data we held about you. Past
          orders stay as sales records without your personal details.
        </p>
        <LocalizedClientLink href="/" className="underline">
          Back to the store
        </LocalizedClientLink>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="flex flex-col gap-y-4">
        <h1 className="text-2xl-semi">Deletion link not valid</h1>
        <p className="text-base-regular">
          Open the link from your deletion email, or start a new deletion from
          your account page.
        </p>
        <LocalizedClientLink
          href="/account/privacy"
          className="underline"
          data-testid="erasure-account-link"
        >
          Go to your account settings
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-y-4" data-testid="erasure-confirm">
      <h1 className="text-2xl-semi">Delete your account</h1>
      <p className="text-base-regular">
        This removes your account and the personal data we hold about you.
        Past orders stay as sales records without your personal details.
      </p>
      <form action={formAction} className="flex flex-col gap-y-3">
        <input type="hidden" name="token" value={token} />
        <SubmitButton
          className="w-full small:w-auto small:self-start bg-red-600 hover:bg-red-700"
          data-testid="erasure-confirm-submit"
        >
          Delete my data now
        </SubmitButton>
      </form>
      <ErrorMessage
        error={message?.state === "error" ? message.error : null}
        data-testid="erasure-confirm-error"
      />
    </div>
  )
}

export default ConfirmErasureForm
