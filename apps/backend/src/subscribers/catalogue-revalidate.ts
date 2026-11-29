import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { revalidateStorefront } from "../lib/revalidate-storefront"

/**
 * Workflow events and module entity events for the same change both fire, and
 * an import or batch update emits one event per product. Coalesce everything
 * that lands inside one window into a single purge per domain, so a bulk import
 * cannot turn into a burst of hundreds of requests to the storefront.
 */
const FLUSH_DELAY_MS = 1500

const CATALOGUE_EVENTS = [
  // Product, variants, options: title, status (publish/unpublish), prices set
  // through the variant form.
  "product.created",
  "product.updated",
  "product.deleted",
  "product-variant.created",
  "product-variant.updated",
  "product-variant.deleted",
  "product-option.created",
  "product-option.updated",
  "product-option.deleted",
  "product-option-value.updated",
  "product-option-value.deleted",
  "product-tag.created",
  "product-tag.updated",
  "product-tag.deleted",
  "product-type.created",
  "product-type.updated",
  "product-type.deleted",
  // Taxonomy used by listings and navigation.
  "product-category.created",
  "product-category.updated",
  "product-category.deleted",
  "product-collection.created",
  "product-collection.updated",
  "product-collection.deleted",
  // Stock: stocked and reserved quantities change the availability badge.
  "inventory-item.created",
  "inventory-item.updated",
  "inventory-item.deleted",
  "inventory-level.created",
  "inventory-level.updated",
  "inventory-level.deleted",
  // Prices, including price lists and campaign prices.
  "price-list.created",
  "price-list.updated",
  "price-list.deleted",
  "price-list.prices_added",
  "price-list.prices_updated",
  "price-list.prices_removed",
  // Module entity events, for writes that bypass the admin workflows
  // (imports, batch links, plugin workflows, pricing/inventory module calls).
  "product.product.created",
  "product.product.updated",
  "product.product.deleted",
  "product.product-variant.created",
  "product.product-variant.updated",
  "product.product-variant.deleted",
  "product.product-category.created",
  "product.product-category.updated",
  "product.product-category.deleted",
  "product.product-collection.created",
  "product.product-collection.updated",
  "product.product-collection.deleted",
  "inventory.inventory-item.created",
  "inventory.inventory-item.updated",
  "inventory.inventory-item.deleted",
  "inventory.inventory-level.created",
  "inventory.inventory-level.updated",
  "inventory.inventory-level.deleted",
  "pricing.price-list.created",
  "pricing.price-list.updated",
  "pricing.price-list.deleted",
  "pricing.price.created",
  "pricing.price.updated",
  "pricing.price.deleted",
  "pricing.price-set.created",
  "pricing.price-set.updated",
  "pricing.price-set.deleted",
]

const TAG_BY_DOMAIN = {
  product: "products",
  category: "categories",
  collection: "collections",
} as const

const pendingTags = new Set<string>()
let flushTimer: NodeJS.Timeout | null = null

const tagForEvent = (eventName: string): string => {
  if (eventName.includes("categor")) {
    return TAG_BY_DOMAIN.category
  }

  if (eventName.includes("collection")) {
    return TAG_BY_DOMAIN.collection
  }

  return TAG_BY_DOMAIN.product
}

const flush = (): void => {
  flushTimer = null

  const tags = Array.from(pendingTags)
  pendingTags.clear()

  if (tags.length) {
    void revalidateStorefront(tags)
  }
}

export default async function catalogueRevalidate({
  event,
}: SubscriberArgs): Promise<void> {
  pendingTags.add(tagForEvent(event.name))

  if (flushTimer) {
    return
  }

  flushTimer = setTimeout(flush, FLUSH_DELAY_MS)
  flushTimer.unref?.()
}

export const config: SubscriberConfig = {
  event: CATALOGUE_EVENTS,
}
