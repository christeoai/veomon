"use client"

import { openProtectedContent } from "@lib/util/digital-downloads"
import { GUEST_ACCESS_TOKEN_GLOBAL } from "@lib/util/guest-access-token"
import DigitalDownloadsProvider from "@modules/account/components/digital-downloads-provider"
import { DigitalLibrary } from "@makecrypto/medusa-plugin-digital-downloads/storefront"
import ResendAccessLink from "./resend-access-link"
import {
  useId,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react"

// The opaque purchase capability arrives in the URL fragment, so it never
// reaches the server, logs or analytics. The inline head script in
// app/layout.tsx has already stripped the fragment and left the token in a
// window global by the time this renders; reading it there keeps the token out
// of the URL for the whole page-load window, not just from the first render.
// The fragment fallback covers a client-side navigation to this page, where the
// head script does not run again. The module-scoped cache keeps the snapshot
// stable and makes sure the global is consumed exactly once.
let captured: { location: string; token?: string } | undefined

function takeEarlyToken(): string | undefined {
  const store = window as unknown as Record<string, unknown>
  const token = store[GUEST_ACCESS_TOKEN_GLOBAL]
  delete store[GUEST_ACCESS_TOKEN_GLOBAL]
  return typeof token === "string" && token ? token : undefined
}

function readGuestCapability(): string | undefined {
  const location = window.location.pathname + window.location.search
  if (captured?.location === location) return captured.token

  let token = takeEarlyToken()
  const fragment = window.location.hash.slice(1)
  if (fragment) {
    token = token ?? new URLSearchParams(fragment).get("token") ?? undefined
    window.history.replaceState(window.history.state, "", location)
  }
  captured = { location, token }
  return token
}

// The capability is read from the URL, not from an external subscription.
const subscribeToCapability = () => () => {}
const serverCapability = () => undefined

// Guest recovery entry point: read the fragment, prompt for the order email,
// then let the plugin exchange both values for the guest library.
export default function GuestDigitalLibrary() {
  const token = useSyncExternalStore(
    subscribeToCapability,
    readGuestCapability,
    serverCapability
  )
  const [email, setEmail] = useState("")
  const [orderEmail, setOrderEmail] = useState<string>()
  const emailId = useId()

  if (!token) {
    return (
      <div className="flex flex-col gap-y-6">
        <p className="txt-medium text-ui-fg-subtle" role="status">
          This access link is missing or invalid. You can request a new one
          below, or open the link from your order email again.
        </p>
        <ResendAccessLink />
      </div>
    )
  }

  if (!orderEmail) {
    const submitEmail = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const normalized = email.trim()
      if (normalized) setOrderEmail(normalized)
    }

    return (
      <form
        className="flex flex-col gap-y-4 max-w-sm"
        onSubmit={submitEmail}
      >
        <p className="txt-medium text-ui-fg-subtle">
          Enter the email address used for this order to unlock your downloads
          and licenses.
        </p>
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
        <button
          className="txt-compact-medium-plus border border-ui-border-base rounded-rounded px-4 py-2 self-start"
          type="submit"
        >
          Continue
        </button>
      </form>
    )
  }

  return (
    <div className="flex flex-col gap-y-4">
      <button
        className="txt-compact-small-plus underline self-start"
        onClick={() => setOrderEmail(undefined)}
        type="button"
      >
        Use a different order email
      </button>
      <DigitalDownloadsProvider mode="guest">
        <DigitalLibrary
          access={{ guest_token: token, guest_email: orderEmail }}
          heading="Your downloads & licenses"
          onGrant={openProtectedContent}
        />
      </DigitalDownloadsProvider>
    </div>
  )
}
