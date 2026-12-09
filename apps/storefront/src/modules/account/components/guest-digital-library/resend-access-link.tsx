"use client"

import { useId, useState, type FormEvent } from "react"

// The backend answers every well-formed request with the same 202 message, so
// this form cannot (and must not) tell the visitor whether the address matched
// a purchase.
const SENT_MESSAGE =
  "If that email address has guest downloads, we sent a new access link. Check your inbox and spam folder."

type Status = "idle" | "sending" | "sent" | "failed"

export default function ResendAccessLink() {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState<Status>("idle")
  const emailId = useId()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalized = email.trim()
    if (!normalized || status === "sending") return

    setStatus("sending")
    try {
      const response = await fetch("/api/digital-downloads/guest/resend", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: normalized }),
      })
      setStatus(response.ok ? "sent" : "failed")
    } catch {
      setStatus("failed")
    }
  }

  return (
    <div className="flex flex-col gap-y-4 max-w-sm border-t border-ui-border-base pt-8">
      <div className="flex flex-col gap-y-1">
        <h2 className="txt-compact-large-plus">Need a new access link?</h2>
        <p className="txt-medium text-ui-fg-subtle">
          Enter the email address you used at checkout and we will send a fresh
          link to your guest downloads and licenses.
        </p>
      </div>

      {status === "sent" ? (
        <p className="txt-medium text-ui-fg-subtle" role="status">
          {SENT_MESSAGE}
        </p>
      ) : (
        <form className="flex flex-col gap-y-4" onSubmit={submit}>
          <div className="flex flex-col gap-y-2">
            <label className="txt-compact-small-plus" htmlFor={emailId}>
              Order email
            </label>
            <input
              autoComplete="email"
              className="txt-medium border border-ui-border-base rounded-rounded px-3 py-2 bg-ui-bg-field"
              id={emailId}
              maxLength={320}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
              type="email"
              value={email}
            />
          </div>
          {status === "failed" && (
            <p className="txt-small text-ui-fg-error" role="alert">
              We could not send the request just now. Please try again.
            </p>
          )}
          <button
            className="txt-compact-medium-plus border border-ui-border-base rounded-rounded px-4 py-2 self-start"
            disabled={status === "sending"}
            type="submit"
          >
            {status === "sending" ? "Sending…" : "Email me a new link"}
          </button>
        </form>
      )}
    </div>
  )
}
