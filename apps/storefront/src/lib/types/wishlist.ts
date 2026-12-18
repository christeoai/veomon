export type WishlistProduct = {
  id?: string
  handle?: string
  title?: string
  thumbnail?: string | null
}

export type WishlistItem = {
  id: string
  product_variant_id?: string
  product_variant?: {
    id?: string
    title?: string | null
    product?: WishlistProduct | null
  } | null
}

export type Wishlist = {
  id: string
  name?: string | null
  items?: WishlistItem[]
  items_count?: number
}
