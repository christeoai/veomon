"use client"

import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import { Button, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import { isEqual } from "lodash"
import { useParams } from "next/navigation"
import { useMemo, useState } from "react"

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) =>
  variantOptions?.reduce((acc: Record<string, string>, option) => {
    if (option.option_id) {
      acc[option.option_id] = option.value
    }
    return acc
  }, {}) ?? {}

/**
 * Live price, stock and add-to-cart for a product bound to a CMS block.
 * The product itself is fetched server-side for the active region.
 */
export default function ProductShowcaseCard({
  product,
}: {
  product: HttpTypes.StoreProduct
}) {
  const countryCode = useParams().countryCode as string
  const defaultVariant =
    product.variants?.find(isVariantInStock) ?? product.variants?.[0]

  const [options, setOptions] = useState<Record<string, string | undefined>>(
    () => optionsAsKeymap(defaultVariant?.options ?? null)
  )
  const [isAdding, setIsAdding] = useState(false)
  const [added, setAdded] = useState(false)

  const selectedVariant = useMemo(() => {
    if (!product.variants?.length) {
      return undefined
    }

    return product.variants.find((variant) =>
      isEqual(optionsAsKeymap(variant.options), options)
    )
  }, [product.variants, options])

  const inStock = isVariantInStock(selectedVariant)
  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId: selectedVariant?.id,
  })
  const price = selectedVariant ? variantPrice : cheapestPrice

  const handleAddToCart = async () => {
    if (!selectedVariant?.id) {
      return
    }

    setIsAdding(true)
    try {
      await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
      notifyCartUpdated()
      setAdded(true)
      window.setTimeout(() => setAdded(false), 2500)
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-4 rounded-large border border-ui-border-base p-4">
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="group"
      >
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          alt={product.title}
          size="square"
        />
        <div className="mt-3 flex items-start justify-between gap-x-4">
          <Text className="txt-compact-medium text-ui-fg-base group-hover:text-ui-fg-interactive">
            {product.title}
          </Text>
          {price && (
            <div className="shrink-0 text-right">
              <Text
                className={
                  price.price_type === "sale"
                    ? "txt-compact-medium text-ui-fg-interactive"
                    : "txt-compact-medium text-ui-fg-base"
                }
              >
                {price.calculated_price}
              </Text>
              {price.price_type === "sale" && (
                <Text className="txt-small text-ui-fg-muted line-through">
                  {price.original_price}
                </Text>
              )}
            </div>
          )}
        </div>
      </LocalizedClientLink>

      {(product.variants?.length ?? 0) > 1 && (
        <div className="flex flex-col gap-y-3">
          {(product.options ?? []).map((option) => (
            <label
              key={option.id}
              className="flex flex-col gap-y-1 txt-compact-small text-ui-fg-subtle"
            >
              {option.title}
              <select
                value={options[option.id] ?? ""}
                onChange={(event) =>
                  setOptions((prev) => ({
                    ...prev,
                    [option.id]: event.target.value,
                  }))
                }
                className="h-9 rounded-rounded border border-ui-border-base bg-ui-bg-base px-3 txt-compact-small text-ui-fg-base focus:outline-none focus:ring-2 focus:ring-ui-border-interactive"
              >
                <option value="" disabled>
                  Select {option.title?.toLowerCase()}
                </option>
                {(option.values ?? []).map((value) => (
                  <option key={value.id ?? value.value} value={value.value}>
                    {value.value}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-x-3">
        <Text
          className={
            inStock
              ? "txt-small text-ui-fg-muted"
              : "txt-small text-ui-fg-error"
          }
        >
          {inStock ? "In stock" : "Out of stock"}
        </Text>
        <Button
          type="button"
          variant="primary"
          size="small"
          className="min-w-[120px]"
          isLoading={isAdding}
          disabled={!inStock || !selectedVariant}
          onClick={handleAddToCart}
        >
          {added ? "Added" : "Add to cart"}
        </Button>
      </div>
    </div>
  )
}
