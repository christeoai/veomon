"use client"

import { getWishlistCount } from "@lib/data/wishlist"
import { WISHLIST_UPDATED_EVENT } from "@lib/util/wishlist-events"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

const WishlistButton = () => {
  const [count, setCount] = useState(0)
  const pathname = usePathname()

  // Statically rendered pages cannot read the wishlist cookie on the server,
  // so the count is loaded in the browser like the cart count.
  useEffect(() => {
    let active = true

    const load = () => {
      getWishlistCount()
        .then((value) => {
          if (active) {
            setCount(value)
          }
        })
        .catch(() => {})
    }

    load()
    window.addEventListener(WISHLIST_UPDATED_EVENT, load)
    return () => {
      active = false
      window.removeEventListener(WISHLIST_UPDATED_EVENT, load)
    }
  }, [pathname])

  return (
    <LocalizedClientLink
      className="hover:text-ui-fg-base"
      href="/wishlist"
      data-testid="nav-wishlist-link"
    >{`Wishlist (${count})`}</LocalizedClientLink>
  )
}

export default WishlistButton
