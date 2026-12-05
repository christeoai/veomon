"use client"

import {
  isAdyen,
  isMakepay,
  isManual,
  isPaypal,
  isStripeLike,
} from "@lib/constants"
import {
  initiatePaymentSession,
  placeOrder,
  startHostedCheckout,
} from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { Button, Text } from "@modules/common/components/ui"
import { MedusaNextPayPalAdapter } from "@easypayment/medusa-paypal-ui"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useParams, useRouter } from "next/navigation"
import React, { useState } from "react"
import ErrorMessage from "../error-message"
import { getPaymentErrorMessage } from "@lib/util/payment-error"
import AdyenPaymentButton from "./adyen-payment-button"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  // Provider chosen in the payment step. The cart may still carry pending
  // sessions from earlier attempts, so the session list order is not reliable.
  selectedProviderId?: string | null
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  selectedProviderId,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const sessions = cart.payment_collection?.payment_sessions ?? []

  const paymentSession = selectedProviderId
    ? sessions.find(
        (session) =>
          session.provider_id === selectedProviderId &&
          session.status === "pending"
      ) ?? sessions.find((session) => session.provider_id === selectedProviderId)
    : // No choice in the URL (old link, reload): prefer the pending session and
      // otherwise keep the previous first-session behaviour.
      sessions.find((session) => session.status === "pending") ?? sessions[0]

  switch (true) {
    case isStripeLike(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isAdyen(paymentSession?.provider_id):
      return (
        <AdyenPaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isPaypal(paymentSession?.provider_id):
      return (
        <PayPalPaymentButton
          notReady={notReady}
          cart={cart}
          providerId={paymentSession?.provider_id ?? ""}
          data-testid={dataTestId}
        />
      )
    case isMakepay(paymentSession?.provider_id):
      return (
        <MakepayPaymentButton
          notReady={notReady}
          cart={cart}
          providerId={paymentSession?.provider_id ?? ""}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton notReady={notReady} data-testid={dataTestId} />
      )
    default:
      return <Button disabled>Select a payment method</Button>
  }
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(err.message)
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const stripe = useStripe()
  const elements = useElements()
  const { countryCode } = useParams()

  const disabled = !stripe || !elements ? true : false

  const handlePayment = async () => {
    if (!stripe || !elements || !cart) {
      return
    }

    setSubmitting(true)

    await stripe
      .confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/api/payment-return?cart_id=${cart.id}&country_code=${countryCode}`,
          payment_method_data: {
            billing_details: {
              name:
                cart.billing_address?.first_name +
                " " +
                cart.billing_address?.last_name,
              address: {
                city: cart.billing_address?.city ?? undefined,
                country: cart.billing_address?.country_code ?? undefined,
                line1: cart.billing_address?.address_1 ?? undefined,
                line2: cart.billing_address?.address_2 ?? undefined,
                postal_code: cart.billing_address?.postal_code ?? undefined,
                state: cart.billing_address?.province ?? undefined,
              },
              email: cart.email,
              phone: cart.billing_address?.phone ?? undefined,
            },
          },
        },
        // Only leave the site when the selected method actually requires it, so
        // card payments still complete inline.
        redirect: "if_required",
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
            return
          }

          setErrorMessage(getPaymentErrorMessage(error))
          setSubmitting(false)
          return
        }

        if (
          paymentIntent.status === "requires_capture" ||
          paymentIntent.status === "succeeded"
        ) {
          onPaymentCompleted()
          return
        }

        setSubmitting(false)
      })
      .catch((error) => {
        setErrorMessage(getPaymentErrorMessage(error))
        setSubmitting(false)
      })
  }

  return (
    <>
      <Button
        disabled={disabled || notReady}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const PayPalPaymentButton = ({
  cart,
  providerId,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  providerId: string
  notReady: boolean
  "data-testid"?: string
}) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const router = useRouter()

  const backendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL

  const handlePaymentCompleted = async () => {
    setErrorMessage(null)

    await placeOrder(cart.id).catch((err) => {
      setErrorMessage(err instanceof Error ? err.message : String(err))
    })
  }

  // PayPal can fail without the page ever changing (window closed, session
  // expired) and the config may still be unavailable, so review needs its own
  // way out: recreate the payment session and remount the adapter for fresh
  // buttons instead of leaving the shopper on a dead-end step.
  const handleRetry = async () => {
    if (!providerId || retrying) return

    setRetrying(true)
    setErrorMessage(null)

    try {
      await initiatePaymentSession(cart, { provider_id: providerId })
      setAttempt((current) => current + 1)
      router.refresh()
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err))
    } finally {
      setRetrying(false)
    }
  }

  if (!providerId || !backendUrl) {
    return <Button disabled>Select a payment method</Button>
  }

  return (
    <div data-testid={dataTestId}>
      {notReady ? (
        <Button disabled>Place order</Button>
      ) : (
        <MedusaNextPayPalAdapter
          key={`${providerId}-${attempt}`}
          cartId={cart.id}
          selectedProviderId={providerId}
          baseUrl={backendUrl}
          publishableApiKey={process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY}
          currencyCode={cart.currency_code}
          onSuccess={handlePaymentCompleted}
          onError={(message) => setErrorMessage(message)}
        />
      )}
      <ErrorMessage
        error={errorMessage}
        data-testid="paypal-payment-error-message"
      />
      <div className="flex items-center gap-x-3 mt-4">
        <Text className="txt-small text-ui-fg-subtle">
          Having trouble with PayPal?
        </Text>
        <Button
          variant="secondary"
          size="small"
          isLoading={retrying}
          onClick={handleRetry}
          data-testid="paypal-retry-button"
        >
          Retry PayPal
        </Button>
      </div>
    </div>
  )
}

const MAKEPAY_ORDER_ID_KEY = "makepay_order_id"
const MAKEPAY_RETURN_STATE_KEY = "makepay_return_state"
const MAKEPAY_COUNTRY_CODE_KEY = "makepay_country_code"

const MakepayPaymentButton = ({
  cart,
  providerId,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  providerId: string
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handlePayment = async () => {
    setSubmitting(true)
    setErrorMessage(null)

    try {
      // The order is created first, so it still exists when MakePay's webhook
      // arrives with the browser closed; the ID is only used to find it again
      // on the return page.
      const result = await startHostedCheckout(cart.id, providerId)

      sessionStorage.setItem(MAKEPAY_ORDER_ID_KEY, result.orderId)
      sessionStorage.setItem(MAKEPAY_RETURN_STATE_KEY, result.returnState)
      sessionStorage.setItem(MAKEPAY_COUNTRY_CODE_KEY, result.countryCode)

      window.location.assign(result.checkoutUrl)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err))
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid={dataTestId}
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="makepay-payment-error-message"
      />
    </>
  )
}

const ManualTestPaymentButton = ({ notReady }: { notReady: boolean }) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(err.message)
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const handlePayment = () => {
    setSubmitting(true)

    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid="submit-order-button"
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
