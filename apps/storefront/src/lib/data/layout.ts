"use server"

import { sdk } from "@lib/config"
import type { SiteLayout } from "@modules/layout/types"
import { HttpTypes } from "@medusajs/types"
import { CATEGORIES_CACHE, COLLECTIONS_CACHE, PUBLIC_CONTENT_CACHE } from "./cache"

/**
 * The footer's categories and collections columns are never copied into the
 * layout document, so they read Medusa instead. They carry the catalogue tag
 * of their own domain, not the layout tag, so a catalogue save can purge just
 * the footer column that changed.
 */
export const listFooterCategories = async (): Promise<
  HttpTypes.StoreProductCategory[]
> =>
  sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      "/store/product-categories",
      {
        query: {
          fields:
            "id,name,handle,parent_category_id,category_children.id,category_children.name,category_children.handle",
          limit: 100,
        },
        ...CATEGORIES_CACHE,
      }
    )
    .then(({ product_categories }) => product_categories)
    .catch((error) => {
      // A footer column is not worth failing a page for, but a silent fallback
      // would hide a down backend or a bad publishable key behind an empty
      // footer.
      console.error("Failed to load footer categories", error)
      return []
    })

export const listFooterCollections = async (): Promise<
  HttpTypes.StoreCollection[]
> =>
  sdk.client
    .fetch<HttpTypes.StoreCollectionListResponse>("/store/collections", {
      query: { fields: "id,handle,title", limit: 100 },
      ...COLLECTIONS_CACHE,
    })
    .then(({ collections }) => collections)
    .catch((error) => {
      console.error("Failed to load footer collections", error)
      return []
    })

/**
 * Falls back to the default layout when the storefront has never been
 * configured or the backend is unreachable.
 */
export const getSiteLayout = async (): Promise<SiteLayout | null> =>
  sdk.client
    .fetch<{ layout: SiteLayout | null }>("/store/cms/layout", {
      method: "GET",
      ...PUBLIC_CONTENT_CACHE,
    })
    .then(({ layout }) => layout ?? null)
    .catch((error) => {
      console.error("Failed to load site layout", error)
      return null
    })
