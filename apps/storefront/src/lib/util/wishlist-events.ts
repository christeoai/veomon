export const WISHLIST_UPDATED_EVENT = "medusa:wishlist-updated"

/** Lets client-loaded wishlist UI refresh after a mutation on statically rendered pages. */
export const notifyWishlistUpdated = () => {
  window.dispatchEvent(new Event(WISHLIST_UPDATED_EVENT))
}
