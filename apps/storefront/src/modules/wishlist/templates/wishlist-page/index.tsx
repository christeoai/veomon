import { retrieveWishlist } from "@lib/data/wishlist"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import AddWishlistItemToCartButton from "@modules/wishlist/components/add-to-cart-button"
 import RemoveWishlistItemButton from "@modules/wishlist/components/remove-wishlist-item-button"

export default async function WishlistPage() {
  const wishlist = await retrieveWishlist()
  const items = wishlist?.items ?? []

  return (
    <div className="w-full" data-testid="wishlist-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-2">
        <h1 className="text-2xl-semi">Wishlist</h1>
        <p className="text-base-regular text-ui-fg-subtle">
          Products you saved. Add more from any product page.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col gap-y-4">
          <p
            className="text-base-regular text-ui-fg-subtle"
            data-testid="wishlist-empty"
          >
            Your wishlist is empty.
          </p>
          <LocalizedClientLink
            href="/store"
            className="text-ui-fg-subtle underline underline-offset-4 hover:text-ui-fg-base w-fit"
            data-testid="wishlist-browse-link"
          >
            Browse products
          </LocalizedClientLink>
        </div>
      ) : (
        <ul
          className="grid grid-cols-1 small:grid-cols-2 gap-6"
          data-testid="wishlist-items"
        >
          {items.map((item) => {
            const variant = item.product_variant
            const product = variant?.product
            const handle = product?.handle

            return (
              <li
                key={item.id}
                className="flex gap-4 border border-ui-border-base rounded-rounded p-4"
                data-testid="wishlist-item"
              >
                <div className="w-24 shrink-0">
                  {handle ? (
                    <LocalizedClientLink href={`/products/${handle}`}>
                      <Thumbnail
                        thumbnail={product?.thumbnail}
                        size="square"
                        alt={product?.title ?? ""}
                      />
                    </LocalizedClientLink>
                  ) : (
                    <Thumbnail
                      thumbnail={product?.thumbnail}
                      size="square"
                      alt={product?.title ?? ""}
                    />
                  )}
                </div>
                <div className="flex flex-col justify-between flex-1 gap-y-2">
                  <div className="flex flex-col gap-y-1">
                    {handle ? (
                      <LocalizedClientLink
                        href={`/products/${handle}`}
                        className="text-base-semi hover:text-ui-fg-subtle"
                      >
                        {product?.title ?? "Product"}
                      </LocalizedClientLink>
                    ) : (
                      <span className="text-base-semi">
                        {product?.title ?? "Product"}
                      </span>
                    )}
                    {variant?.title && variant.title !== "Default" && (
                      <span className="text-small-regular text-ui-fg-subtle">
                        {variant.title}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-x-4">
                    <AddWishlistItemToCartButton
                      variantId={variant?.id ?? item.product_variant_id}
                    />
                    <RemoveWishlistItemButton itemId={item.id} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
