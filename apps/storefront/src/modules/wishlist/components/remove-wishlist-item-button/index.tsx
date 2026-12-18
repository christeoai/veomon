"use client"

import { removeWishlistItem } from "@lib/data/wishlist"
import { notifyWishlistUpdated } from "@lib/util/wishlist-events"
import { useRouter } from "next/navigation"
import { useState } from "react"

const RemoveWishlistItemButton = ({ itemId }: { itemId: string }) => {
  const router = useRouter()
  const [isRemoving, setIsRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRemove = async () => {
    setIsRemoving(true)
    setError(null)

    const result = await removeWishlistItem(itemId)

    if (result.success) {
      notifyWishlistUpdated()
      router.refresh()
    } else {
      setError(result.error ?? "Could not remove this item.")
    }

    setIsRemoving(false)
  }

  return (
    <div className="flex flex-col gap-y-1">
      <button
        type="button"
        onClick={handleRemove}
        disabled={isRemoving}
        className="text-small-regular text-ui-fg-subtle underline underline-offset-4 hover:text-ui-fg-base disabled:opacity-50 w-fit"
        data-testid="remove-wishlist-item"
      >
        {isRemoving ? "Removing..." : "Remove"}
      </button>
      {error && (
        <span className="text-small-regular text-red-600">{error}</span>
      )}
    </div>
  )
}

export default RemoveWishlistItemButton
