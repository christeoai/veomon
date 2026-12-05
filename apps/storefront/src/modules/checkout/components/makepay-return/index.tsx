"use client"

import { useEffect, useState } from "react"

type MakePayCheckoutStatus = {
  payment: {
    status: "pending_authorization" | "paid" | "failed" | "canceled"
    updated_at: string
  }
  terminal: boolean
}

const MAX_ATTEMPTS = 30

const retryDelay = (attempt: number) =>
  Math.min(1_000 * 2 ** Math.min(attempt, 3), 5_000)

const removeStateFromAddressBar = () => {
  const current = new URL(window.location.href)
  current.searchParams.delete("makepay_state")
  window.history.replaceState(
    window.history.state,
    "",
    `${current.pathname}${current.search}${current.hash}`
  )
}

const STATUS_PENDING = "Confirming your MakePay payment..."
const STATUS_PAID_WITHOUT_ORDER =
  "Payment confirmed. Open your order history or confirmation email for details."

const MakepayReturn = () => {
  const [message, setMessage] = useState(STATUS_PENDING)

  useEffect(() => {
    let stopped = false
    let timer: number | undefined
    const controller = new AbortController()

    const schedule = (state: string, attempt: number) => {
      if (attempt >= MAX_ATTEMPTS) {
        setMessage(
          "Your payment is still pending. You can safely close this page."
        )
        return
      }

      timer = window.setTimeout(
        () => void poll(state, attempt),
        retryDelay(attempt)
      )
    }

    async function poll(state: string, attempt: number): Promise<void> {
      try {
        const backend = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
        if (!backend) {
          throw new Error("The Medusa backend URL is not configured.")
        }

        const endpoint = new URL("/store/makepay/checkout-status", backend)
        endpoint.searchParams.set("state", state)
        const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY

        const response = await fetch(endpoint, {
          cache: "no-store",
          headers: publishableKey
            ? { "x-publishable-api-key": publishableKey }
            : undefined,
          signal: controller.signal,
        })

        if (response.status === 404) {
          sessionStorage.removeItem("makepay_return_state")
          setMessage("This MakePay return state is invalid.")
          return
        }

        if (!response.ok) {
          throw new Error("Unable to verify the MakePay payment.")
        }

        const result = (await response.json()) as MakePayCheckoutStatus

        if (!result.payment || typeof result.payment.status !== "string") {
          throw new Error("MakePay returned an invalid checkout status.")
        }

        if (result.payment.status === "paid") {
          const storedOrderId = sessionStorage.getItem("makepay_order_id")
          const countryCode = sessionStorage.getItem("makepay_country_code")
          sessionStorage.removeItem("makepay_return_state")

          if (!storedOrderId || !countryCode) {
            setMessage(STATUS_PAID_WITHOUT_ORDER)
            return
          }

          sessionStorage.removeItem("makepay_order_id")
          sessionStorage.removeItem("makepay_country_code")

          window.location.replace(
            `/${encodeURIComponent(countryCode)}/order/${encodeURIComponent(
              storedOrderId
            )}/confirmed`
          )
          return
        }

        if (
          result.payment.status === "failed" ||
          result.payment.status === "canceled"
        ) {
          sessionStorage.removeItem("makepay_return_state")
          setMessage(
            `MakePay payment ${result.payment.status}. Return to checkout to try again.`
          )
          return
        }

        schedule(state, attempt + 1)
      } catch (error) {
        if (
          stopped ||
          (error instanceof DOMException && error.name === "AbortError")
        ) {
          return
        }

        if (attempt + 1 >= MAX_ATTEMPTS) {
          setMessage(
            "MakePay status is temporarily unavailable. Check your order history before trying again."
          )
          return
        }

        schedule(state, attempt + 1)
      }
    }

    const start = async () => {
      const currentUrl = new URL(window.location.href)
      const queryState = currentUrl.searchParams.get("makepay_state")
      const state = queryState || sessionStorage.getItem("makepay_return_state")

      if (!state) {
        setMessage("The MakePay return state is missing.")
        return
      }

      // Keep the state before stripping the URL so a development replay can
      // recover it; the URL copy is bearer-like and should not linger.
      sessionStorage.setItem("makepay_return_state", state)
      removeStateFromAddressBar()

      await poll(state, 0)
    }

    void start()

    return () => {
      stopped = true
      controller.abort()
      if (timer !== undefined) {
        window.clearTimeout(timer)
      }
    }
  }, [])

  return (
    <div className="content-container py-16" data-testid="makepay-return">
      <h1 className="text-2xl-semi mb-4">MakePay payment</h1>
      <p role="status">{message}</p>
    </div>
  )
}

export default MakepayReturn
