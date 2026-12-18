import { Metadata } from "next"

import WishlistPage from "@modules/wishlist/templates/wishlist-page"

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Products you saved.",
}

export default function WishlistRoute() {
  return (
    <div className="py-12 content-container">
      <WishlistPage />
    </div>
  )
}
