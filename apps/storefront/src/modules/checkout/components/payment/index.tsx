"use client"
import { MedusaNextPayPalAdapter } from "@easypayment/medusa-paypal-ui"
import { RadioGroup } from "@headlessui/react"
import { getPaymentInfo, isStripeLike } from "@lib/constants"
import { initiatePaymentSession, placeOrder } from "@lib/data/cart"
import { CheckCircleSolid, CreditCard } from "@medusajs/icons"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentContainer, {
  StripePaymentContainer,
} from "@modules/checkout/components/payment-container"
import Divider from "@modules/common/components/divider"
import {
  Button,
  Container,
  Heading,
  Text,
  clx,
} from "@modules/common/components/ui"
import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"

// Provider ids registered by @easypayment/medusa-payment-paypal.
const PAYPAL_PROVIDER_ID = "pp_paypal_paypal"
const PAYPAL_CARD_PROVIDER_ID = "pp_paypal_card_paypal_card"
const PAYPAL_PROVIDER_IDS = [PAYPAL_PROVIDER_ID, PAYPAL_CARD_PROVIDER_ID]

const isPayPalProvider = (id?: string) =>
  !!id && PAYPAL_PROVIDER_IDS.includes(id)

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: HttpTypes.StoreCart
  availablePaymentMethods: { id: string }[]
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  // A cart can keep pending sessions from earlier attempts, so the choice made
  // in the payment step (carried in the URL) beats whatever session is first.
  const pendingSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession) => paymentSession.status === "pending"
  )

  const [isLoading, setIsLoading] = useState(false)
  const [errorState, setErrorState] = useState<{
    message: string
    isOpen: boolean
  } | null>(null)
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    () => searchParams.get("payment_provider") ?? pendingSession?.provider_id ?? ""
  )
  // PayPal and the hosted card fields stay hidden until /store/paypal/config
  // confirms the backend has usable credentials: without them the browser SDK
  // cannot be initialised, so offering the options would only fail on click.
  const [paypalEnabled, setPaypalEnabled] = useState(false)
  const [paypalTitle, setPaypalTitle] = useState("PayPal")
  const [cardEnabled, setCardEnabled] = useState(false)
  const [cardTitle, setCardTitle] = useState("Credit or Debit Card")
  const [paypalLoading, setPaypalLoading] = useState(false)
  // Bumping the key remounts the PayPal adapter, which is the only way back
  // after its SDK failed to initialise or a payment attempt errored out.
  const [paypalRetryKey, setPaypalRetryKey] = useState(0)

  // Only the session for the selected provider describes this checkout; a
  // leftover pending session for another provider must not be shown as the
  // chosen method or count as ready.
  const activeSession =
    cart.payment_collection?.payment_sessions?.find(
      (paymentSession) =>
        paymentSession.status === "pending" &&
        paymentSession.provider_id === selectedPaymentMethod
    ) ?? (selectedPaymentMethod ? undefined : pendingSession)

  const isOpen = searchParams.get("step") === "payment"

  // An error belongs to the step it was raised on: leaving and re-opening the
  // step hides it without an effect resetting state.
  const error =
    errorState && errorState.isOpen === isOpen ? errorState.message : null

  const setError = useCallback(
    (message: string | null) =>
      setErrorState(message ? { message, isOpen } : null),
    [isOpen]
  )

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)

    if (!isStripeLike(method) && !isPayPalProvider(method)) return

    if (isPayPalProvider(method)) setPaypalLoading(true)

    try {
      await initiatePaymentSession(cart, {
        provider_id: method,
      })
    } finally {
      if (isPayPalProvider(method)) setPaypalLoading(false)
    }
  }

  // PayPal reads its on/off flags and button labels from Medusa Admin, so the
  // checkout hides a disabled provider and shows the configured titles.
  useEffect(() => {
    if (!isOpen) return

    const backendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
    if (!backendUrl) return

    const key = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
    const controller = new AbortController()

    const clearSelection = (providerId: string) =>
      setSelectedPaymentMethod((current) =>
        current === providerId ? "" : current
      )

    const setPayPalAvailability = (available: boolean) => {
      setPaypalEnabled(available)
      setCardEnabled(available)

      // A hidden provider must not stay selected: its radio disappears but the
      // submit button would stay disabled, leaving no way forward.
      if (!available) {
        clearSelection(PAYPAL_PROVIDER_ID)
        clearSelection(PAYPAL_CARD_PROVIDER_ID)
      }
    }

    const loadPayPalConfig = async () => {
      try {
        const response = await fetch(`${backendUrl}/store/paypal/config`, {
          headers: key ? { "x-publishable-api-key": key } : {},
          signal: controller.signal,
        })

        // 403 (PayPal disabled in Admin) and every other non-2xx error, the 500
        // returned before credentials are saved included, hide both options.
        if (!response.ok) {
          setPayPalAvailability(false)
          return
        }

        const config = await response.json()

        // Without a client_id the PayPal JS SDK cannot mount, so the provider
        // must not be offered even when the request itself succeeded.
        if (typeof config?.client_id !== "string" || !config.client_id) {
          setPayPalAvailability(false)
          return
        }

        setPayPalAvailability(true)

        if (typeof config?.paypal_enabled === "boolean") {
          setPaypalEnabled(config.paypal_enabled)
          if (!config.paypal_enabled) clearSelection(PAYPAL_PROVIDER_ID)
        }
        if (typeof config?.paypal_title === "string" && config.paypal_title)
          setPaypalTitle(config.paypal_title)
        if (typeof config?.card_enabled === "boolean") {
          setCardEnabled(config.card_enabled)
          if (!config.card_enabled) clearSelection(PAYPAL_CARD_PROVIDER_ID)
        }
        if (typeof config?.card_title === "string" && config.card_title)
          setCardTitle(config.card_title)
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setPaypalLoading(false)
          setPayPalAvailability(false)
        }
      }
    }

    void loadPayPalConfig()
    return () => controller.abort()
  }, [isOpen])

  const filteredPaymentMethods = useMemo(
    () =>
      availablePaymentMethods.filter((paymentMethod) => {
        if (paymentMethod.id === PAYPAL_PROVIDER_ID) return paypalEnabled
        if (paymentMethod.id === PAYPAL_CARD_PROVIDER_ID) return cardEnabled
        return true
      }),
    [availablePaymentMethods, cardEnabled, paypalEnabled]
  )

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const paymentReady =
    (activeSession && (cart?.shipping_methods?.length ?? 0) !== 0) || paidByGiftcard

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const handleEdit = () => {
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      const shouldInputPaymentDetails =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession) {
        await initiatePaymentSession(cart, {
          provider_id: selectedPaymentMethod,
        })
      }

      if (!shouldInputPaymentDetails) {
        // The cart can hold leftover pending sessions from earlier attempts,
        // so review needs the provider the shopper actually picked instead of
        // guessing from the session list.
        const reviewParams = new URLSearchParams(searchParams)
        reviewParams.set("step", "review")
        reviewParams.set("payment_provider", selectedPaymentMethod)

        return router.push(pathname + "?" + reviewParams.toString(), {
          scroll: false,
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className={clx(
            "flex flex-row text-3xl-regular gap-x-2 items-baseline",
            {
              "opacity-50 pointer-events-none select-none":
                !isOpen && !paymentReady,
            }
          )}
        >
          Payment
          {!isOpen && paymentReady && <CheckCircleSolid />}
        </Heading>
        {!isOpen && paymentReady && (
          <Text>
            <button
              onClick={handleEdit}
              className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="edit-payment-button"
            >
              Edit
            </button>
          </Text>
        )}
      </div>
      <div>
        <div className={isOpen ? "block" : "hidden"}>
          {!paidByGiftcard && filteredPaymentMethods?.length > 0 && (
            <>
              <RadioGroup
                value={selectedPaymentMethod}
                onChange={(value: string) => setPaymentMethod(value)}
              >
                {filteredPaymentMethods.map((paymentMethod) => (
                  <div key={paymentMethod.id}>
                    {isStripeLike(paymentMethod.id) ? (
                      <StripePaymentContainer
                        paymentProviderId={paymentMethod.id}
                        selectedPaymentOptionId={selectedPaymentMethod}
                        setError={setError}
                        setPaymentComplete={setPaymentComplete}
                      />
                    ) : (
                      <PaymentContainer
                        paymentProviderId={paymentMethod.id}
                        selectedPaymentOptionId={selectedPaymentMethod}
                        title={
                          paymentMethod.id === PAYPAL_PROVIDER_ID
                            ? paypalTitle
                            : paymentMethod.id === PAYPAL_CARD_PROVIDER_ID
                              ? cardTitle
                              : undefined
                        }
                      />
                    )}
                  </div>
                ))}
              </RadioGroup>

              {isPayPalProvider(selectedPaymentMethod) && paypalLoading && (
                <Text className="txt-medium text-ui-fg-subtle mt-4">
                  Setting up payment...
                </Text>
              )}

              {isPayPalProvider(selectedPaymentMethod) && !paypalLoading && (
                <div className="mt-4">
                  <MedusaNextPayPalAdapter
                    key={paypalRetryKey}
                    cartId={cart.id}
                    selectedProviderId={selectedPaymentMethod}
                    baseUrl={process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL!}
                    publishableApiKey={
                      process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
                    }
                    currencyCode={cart.currency_code}
                    onSuccess={async () => {
                      await placeOrder(cart.id)
                    }}
                    onError={(message) => setError(message)}
                  />
                </div>
              )}
            </>
          )}

          {paidByGiftcard && (
            <div className="flex flex-col w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          )}

          <ErrorMessage
            error={error}
            data-testid="payment-method-error-message"
          />

          {error && isPayPalProvider(selectedPaymentMethod) && (
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => {
                setError(null)
                setPaypalRetryKey((key) => key + 1)
              }}
              data-testid="retry-paypal-button"
            >
              Retry PayPal
            </Button>
          )}

          <Button
            size="large"
            className="mt-6"
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={
              (isStripeLike(selectedPaymentMethod) && !paymentComplete) ||
              (!selectedPaymentMethod && !paidByGiftcard) ||
              // PayPal and the hosted card fields place the order themselves.
              isPayPalProvider(selectedPaymentMethod)
            }
            data-testid="submit-payment-button"
          >
            {!activeSession && isStripeLike(selectedPaymentMethod)
              ? "Enter payment details"
              : "Continue to review"}
          </Button>
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {cart && paymentReady && activeSession ? (
            <div className="flex items-start gap-x-1 w-full">
              <div className="flex flex-col w-1/3">
                <Text className="txt-medium-plus text-ui-fg-base mb-1">
                  Payment method
                </Text>
                <Text
                  className="txt-medium text-ui-fg-subtle"
                  data-testid="payment-method-summary"
                >
                  {activeSession?.provider_id === PAYPAL_PROVIDER_ID
                    ? paypalTitle
                    : activeSession?.provider_id === PAYPAL_CARD_PROVIDER_ID
                      ? cardTitle
                      : getPaymentInfo(activeSession?.provider_id)?.title ||
                        activeSession?.provider_id}
                </Text>
              </div>
              <div className="flex flex-col w-1/3">
                <Text className="txt-medium-plus text-ui-fg-base mb-1">
                  Payment details
                </Text>
                <div
                  className="flex gap-2 txt-medium text-ui-fg-subtle items-center"
                  data-testid="payment-details-summary"
                >
                  <Container className="flex items-center h-7 w-fit p-2 bg-ui-button-neutral-hover">
                    {getPaymentInfo(selectedPaymentMethod)?.icon || (
                      <CreditCard />
                    )}
                  </Container>
                  <Text>Another step will appear</Text>
                </div>
              </div>
            </div>
          ) : paidByGiftcard ? (
            <div className="flex flex-col w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          ) : null}
        </div>
      </div>
      <Divider className="mt-8" />
    </div>
  )
}

export default Payment
