"use client"

import { isVariantInWishlist, toggleWishlist } from "@lib/data/wishlist"
import { notifyWishlistUpdated } from "@lib/util/wishlist-events"
import { Button } from "@modules/common/components/ui"
import { useEffect, useState } from "react"

type WishlistButtonProps = {
  variantId?: string
  disabled?: boolean
}

const WishlistButton = ({ variantId, disabled }: WishlistButtonProps) => {
  const [isWishlisted, setIsWishlisted] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    isVariantInWishlist(variantId ?? "")
      .then((saved) => {
        if (active) {
          setError(null)
          setIsWishlisted(!!variantId && saved)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [variantId])

  const handleClick = async () => {
    if (!variantId) {
      return
    }

    setIsPending(true)
    setError(null)

    const result = await toggleWishlist(variantId)

    if (result.error) {
      setError(result.error)
    } else {
      setIsWishlisted(result.wishlisted)
      notifyWishlistUpdated()
    }

    setIsPending(false)
  }

  return (
    <div className="flex flex-col gap-y-1">
      <Button
        type="button"
        variant="secondary"
        className="w-full h-10"
        onClick={handleClick}
        isLoading={isPending}
        disabled={!variantId || !!disabled}
        data-testid="wishlist-button"
      >
        {!variantId
          ? "Select variant"
          : isWishlisted
          ? "Saved to wishlist"
          : "Add to wishlist"}
      </Button>
      {error && (
        <span
          className="text-small-regular text-red-600"
          data-testid="wishlist-error"
        >
          {error}
        </span>
      )}
    </div>
  )
}

export default WishlistButton
