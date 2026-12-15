"use client"

import { XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import OrderDigitalDownloads from "@modules/order/components/order-digital-downloads"
import OrderSummary from "@modules/order/components/order-summary"
import ShippingDetails from "@modules/order/components/shipping-details"
import React from "react"

type OrderDetailsTemplateProps = {
  order: HttpTypes.StoreOrder
  /** Customer ID used as the non-secret identity key for digital downloads. */
  customerId?: string | null
}

const OrderDetailsTemplate: React.FC<OrderDetailsTemplateProps> = ({
  order,
  customerId,
}) => {
  return (
    <div className="flex flex-col justify-center gap-y-4">
      <div className="flex gap-2 justify-between items-center">
        <h1 className="text-2xl-semi">Order details</h1>
        <div className="flex items-center gap-x-4">
          {["delivered", "partially_delivered"].includes(
            order.fulfillment_status ?? ""
          ) && (
            <LocalizedClientLink
              href={`/account/returns/new?order_id=${order.id}`}
              className="text-small-semi underline"
              data-testid="request-return-link"
            >
              Request a return or exchange
            </LocalizedClientLink>
          )}
          <LocalizedClientLink
            href="/account/orders"
            className="flex gap-2 items-center text-ui-fg-subtle hover:text-ui-fg-base"
            data-testid="back-to-overview-button"
          >
            <XMark /> Back to overview
          </LocalizedClientLink>
        </div>
      </div>
      <div
        className="flex flex-col gap-4 h-full bg-white w-full"
        data-testid="order-details-container"
      >
        <OrderDetails order={order} showStatus />
        <Items order={order} />
        {customerId ? (
          <OrderDigitalDownloads
            order={{ id: order.id, display_id: order.display_id }}
            identityKey={customerId}
          />
        ) : null}
        <ShippingDetails order={order} />
        <OrderSummary order={order} />
        <Help />
      </div>
    </div>
  )
}

export default OrderDetailsTemplate
