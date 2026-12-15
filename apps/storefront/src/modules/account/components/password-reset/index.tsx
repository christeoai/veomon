"use client"

import {
  requestPasswordReset,
  resetPassword,
  type PasswordResetState,
} from "@lib/data/customer"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

const RequestForm = () => {
  const [message, formAction] = useActionState(requestPasswordReset, null)

  if (message?.state === "sent") {
    return (
      <div
        className="max-w-sm w-full flex flex-col items-center text-center gap-y-4"
        data-testid="password-reset-sent"
      >
        <h1 className="text-large-semi uppercase">Check your email</h1>
        <p className="text-base-regular text-ui-fg-base">
          If an account exists for <strong>{message.email}</strong>, we sent a
          link to reset the password. The link expires in 15 minutes.
        </p>
        <LocalizedClientLink href="/account" className="underline">
          Back to sign in
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div
      className="max-w-sm w-full flex flex-col items-center"
      data-testid="password-reset-request"
    >
      <h1 className="text-large-semi uppercase mb-6">Reset your password</h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-8">
        Enter the email you use to sign in. We will send you a link to choose a
        new password.
      </p>
      <form className="w-full" action={formAction}>
        <Input
          label="Email"
          name="email"
          type="email"
          title="Enter a valid email address."
          autoComplete="email"
          required
          data-testid="email-input"
        />
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="password-reset-error"
        />
        <SubmitButton
          className="w-full mt-6"
          data-testid="password-reset-submit"
        >
          Send reset link
        </SubmitButton>
      </form>
      <span className="text-center text-ui-fg-base text-small-regular mt-6">
        Remembered it?{" "}
        <LocalizedClientLink href="/account" className="underline">
          Sign in
        </LocalizedClientLink>
        .
      </span>
    </div>
  )
}

const NewPasswordForm = ({ token }: { token: string }) => {
  const [message, formAction] = useActionState<PasswordResetState, FormData>(
    resetPassword,
    null
  )

  if (message?.state === "success") {
    return (
      <div
        className="max-w-sm w-full flex flex-col items-center text-center gap-y-4"
        data-testid="password-reset-success"
      >
        <h1 className="text-large-semi uppercase">Password updated</h1>
        <p className="text-base-regular text-ui-fg-base">
          Sign in with your new password.
        </p>
        <LocalizedClientLink href="/account">
          <span className="underline">Go to sign in</span>
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div
      className="max-w-sm w-full flex flex-col items-center"
      data-testid="password-reset-form"
    >
      <h1 className="text-large-semi uppercase mb-6">Choose a new password</h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-8">
        Use at least 8 characters. This link works once.
      </p>
      <form className="w-full" action={formAction}>
        <input type="hidden" name="token" value={token} />
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            data-testid="password-input"
          />
          <Input
            label="Confirm password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            data-testid="confirm-password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="password-reset-error"
        />
        <SubmitButton
          className="w-full mt-6"
          data-testid="password-reset-submit"
        >
          Set new password
        </SubmitButton>
      </form>
      <span className="text-center text-ui-fg-base text-small-regular mt-6">
        Link expired?{" "}
        <LocalizedClientLink href="/reset-password" className="underline">
          Request a new one
        </LocalizedClientLink>
        .
      </span>
    </div>
  )
}

const PasswordReset = ({ token }: { token: string }) =>
  token ? <NewPasswordForm token={token} /> : <RequestForm />

export default PasswordReset
