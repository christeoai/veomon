import { SITE_LAYOUT_CACHE_TAG } from "@modules/layout/types"

export const CMS_LAYOUT_CACHE_TAG = SITE_LAYOUT_CACHE_TAG
export const CMS_PAGES_CACHE_TAG = "cms-pages"
export const PRODUCTS_CACHE_TAG = "products"
export const CATEGORIES_CACHE_TAG = "categories"
export const COLLECTIONS_CACHE_TAG = "collections"

/**
 * Cache policy for public storefront reads. Every entry shares a 60s window
 * and one tag, so nothing is served older than a minute and a CMS/backend
 * save can purge the affected domain through /api/revalidate.
 *
 * The tag names must match the strings the purger sends (see
 * packages/medusa-plugin-cms/src/lib/cache-tags.ts for the plugin side and the
 * backend catalogue subscriber).
 *
 * Per-customer reads (signed-in prices, the customer profile, the order list)
 * must not use it. Next folds the authorization header into the cache key, so
 * such an entry is never shared with another visitor, but it is also pointless:
 * the data has to show a just-placed order or a profile edit.
 */
export const PUBLIC_CONTENT_CACHE = {
  next: { revalidate: 60, tags: [CMS_LAYOUT_CACHE_TAG] },
}

export const CMS_PAGES_CACHE = {
  next: { revalidate: 60, tags: [CMS_PAGES_CACHE_TAG] },
}

export const PRODUCTS_CACHE = {
  next: { revalidate: 60, tags: [PRODUCTS_CACHE_TAG] },
}

export const CATEGORIES_CACHE = {
  next: { revalidate: 60, tags: [CATEGORIES_CACHE_TAG] },
}

export const COLLECTIONS_CACHE = {
  next: { revalidate: 60, tags: [COLLECTIONS_CACHE_TAG] },
}
