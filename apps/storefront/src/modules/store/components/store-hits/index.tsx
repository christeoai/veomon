"use client"

import type { Hit } from "instantsearch.js"
import { useEffect, useState } from "react"
import { useHits, useInstantSearch } from "react-instantsearch"

import { getWishlistVariantIdsByProduct } from "@lib/data/wishlist"
import useSearchSettled from "@lib/hooks/use-search-settled"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"
import Thumbnail from "@modules/products/components/thumbnail"
import WishlistIconButton from "@modules/products/components/wishlist-icon-button"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import SearchPagination from "./pagination"
import HitPrice, { HitPricing } from "./price"

type ProductHit = Hit<
  {
    title: string | null
    handle: string | null
    thumbnail: string | null
  } & HitPricing
>

type StoreHitsProps = {
  hitsPerPage: number
  currencyCode: string
}

const StoreHits = ({ hitsPerPage, currencyCode }: StoreHitsProps) => {
  const { items } = useHits<ProductHit>()
  const { status, error, indexUiState } = useInstantSearch()
  const { isSearching, hasNoResultsYet } = useSearchSettled()

  const [variantIds, setVariantIds] = useState<Record<string, string>>({})
  const productIdsKey = items.map((hit) => hit.objectID).join(",")

  useEffect(() => {
    const productIds = productIdsKey ? productIdsKey.split(",") : []

    if (!productIds.length) {
      return
    }

    let active = true

    getWishlistVariantIdsByProduct(productIds)
      .then((map) => {
        if (active) {
          setVariantIds(map)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [productIdsKey])

  const { page, ...refinements } = indexUiState
  const currentPage = page ?? 1
  const refinementKey = JSON.stringify(refinements)

  // Last page/filters seen with a settled search. Adjusting it during render
  // keeps the comparison below free of render-time ref reads and effects.
  const [settled, setSettled] = useState({ page: currentPage, refinementKey })

  if (
    !isSearching &&
    (settled.page !== currentPage || settled.refinementKey !== refinementKey)
  ) {
    setSettled({ page: currentPage, refinementKey })
  }

  const isPagingOnly =
    refinementKey === settled.refinementKey && currentPage !== settled.page

  const showSkeleton = hasNoResultsYet || (isSearching && isPagingOnly)

  if (status === "error") {
    return (
      <Text
        className="py-16 text-center text-ui-fg-error"
        data-testid="products-error"
      >
        Couldn&apos;t load products
        {error?.message ? `: ${error.message}` : "."}
      </Text>
    )
  }

  return (
    <>
      {showSkeleton ? (
        <SkeletonProductGrid numberOfProducts={hitsPerPage} />
      ) : !items.length ? (
        <Text
          className="py-16 text-center text-ui-fg-subtle"
          data-testid="no-products"
        >
          No products matched these filters.
        </Text>
      ) : (
        <ul
          className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8"
          data-testid="products-list"
        >
          {items.map((hit) =>
            hit.handle ? (
              <li key={hit.objectID}>
                <div className="relative group" data-testid="product-card">
                  <WishlistIconButton variantId={variantIds[hit.objectID]} />
                  <LocalizedClientLink
                    href={`/products/${hit.handle}`}
                    className="group"
                  >
                    <div data-testid="product-wrapper">
                      <Thumbnail thumbnail={hit.thumbnail} size="full" />
                      <div className="flex txt-compact-medium mt-4 justify-between">
                        <Text
                          className="text-ui-fg-subtle"
                          data-testid="product-title"
                        >
                          {hit.title}
                        </Text>
                        <HitPrice hit={hit} currencyCode={currencyCode} />
                      </div>
                    </div>
                  </LocalizedClientLink>
                </div>
              </li>
            ) : null
          )}
        </ul>
      )}
      <SearchPagination />
    </>
  )
}

export default StoreHits
