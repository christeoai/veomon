import { Container, Heading, Text } from "@modules/common/components/ui"

import { getPaymentInfo, isStripeLike } from "@lib/constants"
import Divider from "@modules/common/components/divider"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PAYMENT_STATUS_LABELS: Record<
  HttpTypes.StoreOrder["payment_status"],
  string
> = {
  not_paid: "not paid",
  awaiting: "awaiting payment",
  authorized: "authorized",
  partially_authorized: "partially authorized",
  captured: "paid",
  partially_captured: "partially paid",
  partially_refunded: "partially refunded",
  refunded: "refunded",
  canceled: "canceled",
  requires_action: "action required",
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const payment = order.payment_collections?.[0].payments?.[0]
  const isCaptured = ["captured", "partially_captured"].includes(
    order.payment_status
  )
  const paymentTimestamp = isCaptured ? payment?.captured_at : undefined
  const paymentStatus = PAYMENT_STATUS_LABELS[order.payment_status]
  const formattedPaymentTimestamp = paymentTimestamp
    ? paymentTimestamp instanceof Date
      ? paymentTimestamp.toLocaleString()
      : new Date(paymentTimestamp).toLocaleString()
    : undefined
  const paymentStatusDetails = paymentTimestamp
    ? `${paymentStatus} at ${formattedPaymentTimestamp}`
    : paymentStatus

  return (
    <div>
      <Heading level="h2" className="flex flex-row text-3xl-regular my-6">
        Payment
      </Heading>
      <div>
        {payment && (
          <div className="flex items-start gap-x-1 w-full">
            <div className="flex flex-col w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method"
              >
                {getPaymentInfo(payment.provider_id)?.title || payment.provider_id}
              </Text>
            </div>
            <div className="flex flex-col w-2/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                Payment details
              </Text>
              <div className="flex gap-2 txt-medium text-ui-fg-subtle items-center">
                <Container className="flex items-center h-7 w-fit p-2 bg-ui-button-neutral-hover">
                  {getPaymentInfo(payment.provider_id)?.icon}
                </Container>
                <Text data-testid="payment-amount">
                  {isStripeLike(payment.provider_id) && payment.data?.card_last4
                    ? `**** **** **** ${payment.data.card_last4} · ${paymentStatusDetails}`
                    : `${convertToLocale({
                        amount: payment.amount,
                        currency_code: order.currency_code,
                      })} ${paymentStatusDetails}`}
                </Text>
              </div>
            </div>
          </div>
        )}
      </div>

      <Divider className="mt-8" />
    </div>
  )
}

export default PaymentDetails
