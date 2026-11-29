/**
 * Storefront cache tags this plugin may purge through /api/revalidate. They
 * must match the constants in apps/storefront/src/lib/data/cache.ts; the
 * storefront ignores any tag outside its own allowlist.
 */
export const CACHE_TAGS = {
  layout: "cms-layout",
  pages: "cms-pages",
  products: "products",
  categories: "categories",
  collections: "collections",
} as const
