"use client"

import { isVariantInWishlist, toggleWishlist } from "@lib/data/wishlist"
import { notifyWishlistUpdated } from "@lib/util/wishlist-events"
import { Heart } from "@medusajs/icons"
import { useEffect, useState } from "react"

type WishlistIconButtonProps = {
  variantId?: string
}

const WishlistIconButton = ({ variantId }: WishlistIconButtonProps) => {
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

  if (!variantId) {
    return null
  }

  const handleClick = async () => {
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

  const label = isWishlisted ? "Remove from wishlist" : "Add to wishlist"

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={label}
      aria-pressed={isWishlisted}
      title={error ?? label}
      className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-ui-border-base bg-white/90 shadow-sm hover:bg-white disabled:opacity-50"
      data-testid="card-wishlist-button"
    >
      <Heart
        color={isWishlisted ? "#dc2626" : "currentColor"}
        fill={isWishlisted ? "#dc2626" : "none"}
      />
    </button>
  )
}

export default WishlistIconButton
