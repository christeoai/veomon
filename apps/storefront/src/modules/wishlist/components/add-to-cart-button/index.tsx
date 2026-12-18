"use client"

import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { Button } from "@modules/common/components/ui"
import { useParams } from "next/navigation"
import { useState } from "react"

type AddWishlistItemToCartButtonProps = {
  variantId?: string
}

const AddWishlistItemToCartButton = ({
  variantId,
}: AddWishlistItemToCartButtonProps) => {
  const { countryCode } = useParams() as { countryCode: string }
  const [isAdding, setIsAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAddToCart = async () => {
    if (!variantId) {
      return
    }

    setIsAdding(true)
    setError(null)

    try {
      await addToCart({
        variantId,
        quantity: 1,
        countryCode,
      })
      notifyCartUpdated()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not add this item to the cart."
      )
    }

    setIsAdding(false)
  }

  return (
    <div className="flex flex-col gap-y-1">
      <Button
        type="button"
        variant="primary"
        size="small"
        onClick={handleAddToCart}
        isLoading={isAdding}
        disabled={!variantId}
        className="w-fit"
        data-testid="wishlist-add-to-cart-button"
      >
        {!variantId ? "Unavailable" : "Add to cart"}
      </Button>
      {error && (
        <span className="text-small-regular text-red-600">{error}</span>
      )}
    </div>
  )
}

export default AddWishlistItemToCartButton
