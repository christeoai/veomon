import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import Divider from "@modules/common/components/divider"
import { Text } from "@modules/common/components/ui"
import { HttpTypes } from "@medusajs/types"

const CartTemplate = ({
  cart,
  customer,
  retentionDays,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  retentionDays: number | null
}) => {
  const dayWord = retentionDays === 1 ? "day" : "days"

  return (
    <div className="py-12">
      <div className="content-container" data-testid="cart-container">
        {cart?.items?.length ? (
          <div className="grid grid-cols-1 small:grid-cols-[1fr_360px] gap-x-40">
            <div className="flex flex-col bg-white py-6 gap-y-6">
              {!customer && (
                <>
                  <SignInPrompt />
                  <Divider />
                </>
              )}
              {retentionDays ? (
                <div
                  className="border border-ui-border-base bg-ui-bg-subtle rounded-rounded px-4 py-3"
                  data-testid="cart-validity-notice"
                >
                  <Text className="txt-medium text-ui-fg-subtle">
                    Items in your cart are kept for {retentionDays} {dayWord}.
                    Pay within {retentionDays} {dayWord}, or the items are
                    removed from your cart.
                  </Text>
                </div>
              ) : null}
              <ItemsTemplate cart={cart} />
            </div>
            <div className="relative">
              <div className="flex flex-col gap-y-8 sticky top-12">
                {cart && cart.region && (
                  <>
                    <div className="bg-white py-6">
                      <Summary cart={cart} />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div>
            <EmptyCartMessage />
          </div>
        )}
      </div>
    </div>
  )
}

export default CartTemplate
