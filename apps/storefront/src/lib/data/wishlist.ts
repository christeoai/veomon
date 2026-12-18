"use server"

import { sdk } from "@lib/config"
import type { Wishlist, WishlistItem } from "@lib/types/wishlist"
import { isVariantInStock } from "@lib/util/inventory"
import {
  getAuthHeaders,
  getWishlistId,
  removeWishlistId,
  setWishlistId,
} from "./cookies"

type AuthHeaders = { authorization: string } | Record<string, never>

const findVariantItem = (
  items: WishlistItem[] | undefined,
  variantId: string
): WishlistItem | undefined =>
  items?.find(
    (item) =>
      item.product_variant_id === variantId ||
      item.product_variant?.id === variantId
  )

const errorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return "The wishlist request failed. Try again in a moment."
}

const fetchWishlist = async (
  id: string,
  headers: AuthHeaders
): Promise<Wishlist | null> =>
  sdk.client
    .fetch<Wishlist>(`/store/wishlists/${id}`, {
      method: "GET",
      query: {
        items_limit: 100,
        items_fields: [
          "product_variant.product.title",
          "product_variant.product.handle",
          "product_variant.product.thumbnail",
          "product_variant.product.id",
          "product_variant.id",
          "product_variant.title",
        ],
      },
      headers,
      cache: "no-store",
    })
    .catch(() => null)

const createWishlist = async (headers: AuthHeaders): Promise<Wishlist> =>
  sdk.client.fetch<Wishlist>("/store/wishlists", {
    method: "POST",
    body: {},
    headers,
    cache: "no-store",
  })

// A signed-in customer has a server-side list; a guest holds the list id in a
// cookie, like the cart id. With `create`, a missing list is created (and the
// cookie is stored for guests) so the first save works.
const resolveWishlist = async (
  headers: AuthHeaders,
  create: boolean
): Promise<Wishlist | null> => {
  if ("authorization" in headers) {
    const list = await sdk.client.fetch<{ data: Wishlist[] }>(
      "/store/wishlists",
      {
        method: "GET",
        query: { limit: 1 },
        headers,
        cache: "no-store",
      }
    )
    const existing = list.data?.[0]

    if (existing) {
      return fetchWishlist(existing.id, headers)
    }

    if (!create) {
      return null
    }

    const created = await createWishlist(headers)
    return { ...created, items: created.items ?? [] }
  }

  const guestId = await getWishlistId()

  if (guestId) {
    const wishlist = await fetchWishlist(guestId, headers)

    if (wishlist) {
      return wishlist
    }

    // The guest list no longer exists; drop the stale id.
    await removeWishlistId()
  }

  if (!create) {
    return null
  }

  const created = await createWishlist(headers)
  await setWishlistId(created.id)

  return { ...created, items: created.items ?? [] }
}

export async function retrieveWishlist(): Promise<Wishlist | null> {
  try {
    const headers = await getAuthHeaders()
    return await resolveWishlist(headers, false)
  } catch {
    return null
  }
}

export async function getWishlistCount(): Promise<number> {
  try {
    const headers = await getAuthHeaders()

    if ("authorization" in headers) {
      const result = await sdk.client.fetch<{ total_items_count: number }>(
        "/store/wishlists/total-items-count",
        {
          method: "GET",
          headers,
          cache: "no-store",
        }
      )

      return result.total_items_count ?? 0
    }

    const wishlistId = await getWishlistId()

    if (!wishlistId) {
      return 0
    }

    const result = await sdk.client.fetch<{ total_items_count: number }>(
      "/store/wishlists/total-items-count",
      {
        method: "GET",
        query: { wishlist_id: wishlistId },
        headers,
        cache: "no-store",
      }
    )

    return result.total_items_count ?? 0
  } catch {
    return 0
  }
}

// Search hits carry the product id but not its variants. Resolve the default
// variant for each product so cards can save it without opening the product.
export async function getWishlistVariantIdsByProduct(
  productIds: string[]
): Promise<Record<string, string>> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)))

  if (!uniqueIds.length) {
    return {}
  }

  try {
    const { products } = await sdk.store.product.list({
      id: uniqueIds,
      limit: uniqueIds.length,
      fields: "id,*variants,+variants.inventory_quantity",
    })

    const result: Record<string, string> = {}

    for (const product of products) {
      if (!product.id) {
        continue
      }

      const variants = product.variants ?? []
      const variant = variants.find(isVariantInStock) ?? variants[0]

      if (variant?.id) {
        result[product.id] = variant.id
      }
    }

    return result
  } catch {
    return {}
  }
}

export async function isVariantInWishlist(variantId: string): Promise<boolean> {
  if (!variantId) {
    return false
  }

  const wishlist = await retrieveWishlist()
  return !!findVariantItem(wishlist?.items, variantId)
}

export async function toggleWishlist(
  variantId: string
): Promise<{ wishlisted: boolean; error?: string }> {
  if (!variantId) {
    return { wishlisted: false, error: "Choose a variant first." }
  }

  try {
    const headers = await getAuthHeaders()
    const wishlist = await resolveWishlist(headers, true)

    if (!wishlist) {
      return { wishlisted: false, error: "Could not open your wishlist." }
    }

    const existing = findVariantItem(wishlist.items, variantId)

    if (existing) {
      await sdk.client.fetch(
        `/store/wishlists/${wishlist.id}/items/${existing.id}`,
        {
          method: "DELETE",
          headers,
          cache: "no-store",
        }
      )

      return { wishlisted: false }
    }

    await sdk.client.fetch(`/store/wishlists/${wishlist.id}/add-item`, {
      method: "POST",
      body: { product_variant_id: variantId },
      headers,
      cache: "no-store",
    })

    return { wishlisted: true }
  } catch (error) {
    return { wishlisted: false, error: errorMessage(error) }
  }
}

export async function removeWishlistItem(
  itemId: string
): Promise<{ success: boolean; error?: string }> {
  if (!itemId) {
    return { success: false, error: "Missing wishlist item." }
  }

  try {
    const headers = await getAuthHeaders()
    const wishlist = await resolveWishlist(headers, false)

    if (!wishlist) {
      return { success: false, error: "Wishlist not found." }
    }

    await sdk.client.fetch(
      `/store/wishlists/${wishlist.id}/items/${itemId}`,
      {
        method: "DELETE",
        headers,
        cache: "no-store",
      }
    )

    return { success: true }
  } catch (error) {
    return { success: false, error: errorMessage(error) }
  }
}

// Moves a guest wishlist to the customer who just signed in. The cookie is
// dropped either way so a later sign-out cannot point at the old guest list.
export async function transferGuestWishlist(): Promise<void> {
  const guestId = await getWishlistId()

  if (!guestId) {
    return
  }

  try {
    const headers = await getAuthHeaders()

    if ("authorization" in headers) {
      await sdk.client.fetch(`/store/wishlists/${guestId}/transfer`, {
        method: "POST",
        headers,
        cache: "no-store",
      })
    }
  } catch {
    // A failed transfer must not block sign-in; the customer starts with the
    // lists already on the account.
  } finally {
    await removeWishlistId()
  }
}
