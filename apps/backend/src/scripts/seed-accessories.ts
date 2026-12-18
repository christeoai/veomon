/**
 * Replaces the starter's clothing demo products with an accessories catalogue
 * (two products per category) so the storefront homepage has real products to
 * lay out. Product images live in `apps/backend/static/accessories/`.
 *
 *   npx medusa exec ./src/scripts/seed-accessories.ts
 *
 * Re-running is safe: removed handles are only deleted when they exist, and
 * products whose handle is already present are skipped.
 */
import {
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  deleteCollectionsWorkflow,
  deleteProductCategoriesWorkflow,
  deleteProductsWorkflow,
  updateProductCategoriesWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"

/** Starter demo products (clothing plus a cache probe) to remove. */
const REMOVED_HANDLES = [
  "shorts",
  "t-shirt",
  "sweatshirt",
  "sweatpants",
  "medusa-cache-probe",
]

/** `is_active` has to be set explicitly: the store API hides inactive categories. */
const CATEGORIES = [
  { name: "Earrings", handle: "earrings", rank: 0, is_active: true },
  { name: "Necklaces", handle: "necklaces", rank: 1, is_active: true },
  { name: "Rings", handle: "rings", rank: 2, is_active: true },
  { name: "Bracelets", handle: "bracelets", rank: 3, is_active: true },
]

type Accessory = {
  handle: string
  title: string
  subtitle: string
  description: string
  category: string
  /** Major units, applied to every currency the store supports. */
  price: number
}

const PRODUCTS: Accessory[] = [
  {
    handle: "arc-hoop-earrings",
    title: "Arc Hoop Earrings",
    subtitle: "Thin gold hoops",
    description:
      "Everyday hoops with a light, thin profile. 18k gold plating over recycled brass, with a hinge closure that stays put.",
    category: "earrings",
    price: 45,
  },
  {
    handle: "pearl-drop-earrings",
    title: "Pearl Drop Earrings",
    subtitle: "Freshwater pearl",
    description:
      "A single freshwater pearl on a fine gold hook. Light enough to wear all day, dressy enough for the evening.",
    category: "earrings",
    price: 52,
  },
  {
    handle: "fine-chain-necklace",
    title: "Fine Chain Necklace",
    subtitle: "Layering chain",
    description:
      "A slim cable chain that sits close to the collarbone. Designed to be layered with the pendants and pearls in the collection.",
    category: "necklaces",
    price: 58,
  },
  {
    handle: "pearl-pendant-necklace",
    title: "Pearl Pendant Necklace",
    subtitle: "Single pearl pendant",
    description:
      "One small freshwater pearl suspended from a fine gold chain. Our quietest piece, and the one we wear most.",
    category: "necklaces",
    price: 64,
  },
  {
    handle: "stacking-ring-set",
    title: "Stacking Ring Set",
    subtitle: "Set of three",
    description:
      "Three thin bands made to be worn together or apart. Slightly different widths, so the stack catches the light.",
    category: "rings",
    price: 39,
  },
  {
    handle: "signet-ring",
    title: "Signet Ring",
    subtitle: "Flat oval face",
    description:
      "A pared-back signet with an unengraved oval face. Substantial without being heavy, and comfortable for daily wear.",
    category: "rings",
    price: 49,
  },
  {
    handle: "chain-bracelet",
    title: "Chain Bracelet",
    subtitle: "Slim gold chain",
    description:
      "A fine chain bracelet with an adjustable closure, so it sits the same on every wrist.",
    category: "bracelets",
    price: 44,
  },
  {
    handle: "pearl-charm-bracelet",
    title: "Pearl Charm Bracelet",
    subtitle: "Single pearl charm",
    description:
      "A delicate chain with one moving pearl charm. Meant to be worn next to a watch or stacked with the chain bracelet.",
    category: "bracelets",
    price: 54,
  },
]

/** Clothing categories the starter seed leaves behind; removed once empty. */
const OBSOLETE_CATEGORY_HANDLES = [
  "pants",
  "merch",
  "sweatshirts",
  "shirts",
  "sandals",
  "boots",
  "loafers",
]

/** Starter collections with nothing in them; removed once empty. */
const OBSOLETE_COLLECTION_HANDLES = ["autumn", "winter", "summer"]

/** Products per awaited search-ingestion call. */
const INGEST_CHUNK_SIZE = 25

type StoredFooterColumn = {
  title: string
  source: string
  links: unknown[]
}

type StoredSiteLayout = {
  id: string
  footer_columns?: StoredFooterColumn[]
}

type CmsLayoutService = {
  listCmsSiteLayouts: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<StoredSiteLayout[]>
  updateCmsSiteLayouts: (input: Record<string, unknown>) => Promise<unknown>
}

/**
 * A freshly migrated database has search index tables, but the index only gets
 * an active version once seeding has run (which the backend does on boot).
 */
function isSearchIndexUnavailableError(error: unknown): boolean {
  return (
    error instanceof MedusaError &&
    error.type === MedusaError.Types.NOT_FOUND &&
    error.message.includes("has no active version yet")
  )
}

export default async function seedAccessories({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const backendUrl = (
    process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"
  ).replace(/\/$/, "")

  // ---- Prerequisites -------------------------------------------------------

  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "supported_currencies.currency_code"],
  })

  const salesChannel = salesChannels[0]
  const shippingProfile = shippingProfiles[0]

  if (!salesChannel || !shippingProfile) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "No sales channel or shipping profile found. Run the initial data seed first."
    )
  }

  const currencyCodes: string[] = (stores[0]?.supported_currencies ?? [])
    .map((currency) => currency?.currency_code)
    .filter((code): code is string => Boolean(code))

  if (!currencyCodes.length) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "The store has no supported currencies."
    )
  }

  // ---- Remove the starters clothing demo products --------------------------

  const { data: obsolete } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: REMOVED_HANDLES },
  })

  if (obsolete.length) {
    const obsoleteIds = obsolete.map((product) => product.id as string)

    // Test orders from the starter demo still reserve these inventory items,
    // and Medusa refuses to delete an item that has reservations. The orders
    // themselves are kept: their line items carry their own title and price
    // snapshots, only the stock reservation goes away.
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "inventory_items.inventory_item_id"],
      filters: { product_id: obsoleteIds },
    })
    const inventoryItemIds = variants.flatMap((variant) =>
      (variant.inventory_items ?? [])
        .map((item) => item?.inventory_item_id)
        .filter((id): id is string => Boolean(id))
    )

    if (inventoryItemIds.length) {
      const { data: reservations } = await query.graph({
        entity: "reservation_item",
        fields: ["id"],
        filters: { inventory_item_id: inventoryItemIds },
      })

      if (reservations.length) {
        const inventory = container.resolve(Modules.INVENTORY)

        await inventory.deleteReservationItems(
          reservations.map((reservation) => reservation.id as string)
        )
        logger.warn(
          `Released ${reservations.length} stock reservation(s) held by existing test orders.`
        )
      }
    }

    await deleteProductsWorkflow(container).run({
      input: { ids: obsoleteIds },
    })
    logger.info(
      `Removed ${obsolete.length} demo product(s): ${obsolete
        .map((product) => product.handle)
        .join(", ")}`
    )
  }

  // ---- Categories ----------------------------------------------------------

  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })
  const missingCategories = CATEGORIES.filter(
    (category) =>
      !existingCategories.some((existing) => existing.handle === category.handle)
  )

  if (missingCategories.length) {
    await createProductCategoriesWorkflow(container).run({
      input: { product_categories: missingCategories },
    })
    logger.info(`Created ${missingCategories.length} category(ies)`)
  }

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle", "is_active"],
  })

  // `createProductCategoriesWorkflow` drops `is_active`, and the store API hides
  // inactive categories, so activation is a separate update.
  const inactiveAccessoryCategoryIds = categories
    .filter(
      (category) =>
        !category.is_active &&
        CATEGORIES.some((accessory) => accessory.handle === category.handle)
    )
    .map((category) => category.id as string)

  if (inactiveAccessoryCategoryIds.length) {
    await updateProductCategoriesWorkflow(container).run({
      input: {
        selector: { id: inactiveAccessoryCategoryIds },
        update: { is_active: true },
      },
    })
    logger.info(
      `Activated ${inactiveAccessoryCategoryIds.length} category(ies)`
    )
  }

  const categoryIdByHandle = new Map(
    categories.map((category) => [
      category.handle as string,
      category.id as string,
    ])
  )

  // ---- Products ------------------------------------------------------------

  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["handle"],
  })
  const takenHandles = new Set(
    existingProducts.map((product) => product.handle).filter(Boolean)
  )

  const products = PRODUCTS.filter(
    (product) => !takenHandles.has(product.handle)
  ).map((product) => {
    const imageUrl = `${backendUrl}/static/accessories/${product.handle}.jpg`

    return {
      title: product.title,
      handle: product.handle,
      subtitle: product.subtitle,
      description: product.description,
      status: ProductStatus.PUBLISHED,
      thumbnail: imageUrl,
      images: [{ url: imageUrl }],
      weight: 50,
      shipping_profile_id: shippingProfile.id,
      category_ids: [categoryIdByHandle.get(product.category)].filter(
        (id): id is string => Boolean(id)
      ),
      sales_channels: [{ id: salesChannel.id }],
      options: [{ title: "Size", values: ["One size"] }],
      variants: [
        {
          title: "One size",
          sku: product.handle.toUpperCase(),
          // Accessories have no countable stock here, so the storefront can
          // always add them to a cart or a draft order.
          manage_inventory: false,
          options: { Size: "One size" },
          prices: currencyCodes.map((currency_code) => ({
            amount: product.price,
            currency_code,
          })),
        },
      ],
    }
  })

  if (!products.length) {
    logger.info("Accessories already seeded. Nothing to create.")
  } else {
    await createProductsWorkflow(container).run({
      input: { products: products as never },
    })
    logger.info(`Created ${products.length} accessor(ies)`)
  }

  // Older runs could leave an accessory variant with managed inventory but no
  // stock item, which makes adding it to a cart fail. Accessories have no
  // countable stock, so turn managed inventory off for those variants.
  const { data: accessoryProducts } = await query.graph({
    entity: "product",
    fields: [
      "variants.id",
      "variants.manage_inventory",
      "variants.inventory_items.inventory_item_id",
    ],
    filters: { handle: PRODUCTS.map((product) => product.handle) },
  })
  const unmanagedVariantIds = accessoryProducts.flatMap((product) =>
    (product.variants ?? [])
      .filter(
        (variant) =>
          variant?.manage_inventory &&
          (variant.inventory_items ?? []).length === 0
      )
      .map((variant) => variant?.id)
      .filter((id): id is string => Boolean(id))
  )

  if (unmanagedVariantIds.length) {
    await updateProductVariantsWorkflow(container).run({
      input: {
        selector: { id: unmanagedVariantIds },
        update: { manage_inventory: false },
      },
    })
    logger.info(
      `Turned off managed inventory on ${unmanagedVariantIds.length} accessory variant(s) with no stock item.`
    )
  }

  // ---- Remove leftover clothing categories and empty collections ----------

  // Both are only ever deleted when they hold no products, so a catalogue that
  // still uses them is left untouched.
  const { data: leftoverCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle", "name", "products.id"],
    filters: { handle: OBSOLETE_CATEGORY_HANDLES },
  })

  const emptyCategories = leftoverCategories.filter(
    (category) => (category.products ?? []).length === 0
  )
  const usedCategories = leftoverCategories.filter(
    (category) => (category.products ?? []).length > 0
  )

  if (emptyCategories.length) {
    await deleteProductCategoriesWorkflow(container).run({
      input: emptyCategories.map((category) => category.id as string),
    })
    logger.info(
      `Removed ${emptyCategories.length} empty categor(ies): ${emptyCategories
        .map((category) => category.handle)
        .join(", ")}`
    )
  }

  if (usedCategories.length) {
    logger.warn(
      `Kept categor(ies) that still hold products: ${usedCategories
        .map((category) => category.handle)
        .join(", ")}`
    )
  }

  const { data: leftoverCollections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle", "title", "products.id"],
    filters: { handle: OBSOLETE_COLLECTION_HANDLES },
  })

  const emptyCollections = leftoverCollections.filter(
    (collection) => (collection.products ?? []).length === 0
  )
  const usedCollections = leftoverCollections.filter(
    (collection) => (collection.products ?? []).length > 0
  )

  if (emptyCollections.length) {
    await deleteCollectionsWorkflow(container).run({
      input: {
        ids: emptyCollections.map((collection) => collection.id as string),
      },
    })
    logger.info(
      `Removed ${emptyCollections.length} empty collection(s): ${emptyCollections
        .map((collection) => collection.handle)
        .join(", ")}`
    )
  }

  if (usedCollections.length) {
    logger.warn(
      `Kept collection(s) that still hold products: ${usedCollections
        .map((collection) => collection.handle)
        .join(", ")}`
    )
  }

  // The CMS footer column that listed collections would silently disappear once
  // they are gone, so it falls back to the categories.
  const { data: remainingCollections } = await query.graph({
    entity: "product_collection",
    fields: ["id"],
  })

  if (remainingCollections.length === 0) {
    const cms = container.resolve<CmsLayoutService>("cms")
    const [layout] = await cms.listCmsSiteLayouts(
      {},
      { take: 1, order: { created_at: "ASC" } }
    )

    const footerColumns = layout?.footer_columns ?? []
    const hasCollectionColumn = footerColumns.some(
      (column) => column.source === "collections"
    )

    if (layout && hasCollectionColumn) {
      await cms.updateCmsSiteLayouts({
        id: layout.id,
        footer_columns: footerColumns.map((column) =>
          column.source === "collections"
            ? { ...column, source: "categories" }
            : column
        ),
      })
      logger.info("Footer collection column now lists product categories.")
    }
  }

  // ---- Make sure the search index caught up --------------------------------

  // `product.created` runs through the local event bus, which can lag behind a
  // short-lived `medusa exec` process. `consume` upserts, so replaying it over
  // every product is safe.
  const search = container.resolve(Modules.SEARCH)
  const { data: allProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
  })

  try {
    for (
      let start = 0;
      start < allProducts.length;
      start += INGEST_CHUNK_SIZE
    ) {
      const chunk = allProducts.slice(start, start + INGEST_CHUNK_SIZE)

      await search.ingest({
        name: "product.created",
        data: chunk.map((product) => ({ id: product.id })),
      } as never)
    }
  } catch (error) {
    if (!isSearchIndexUnavailableError(error)) {
      throw error
    }

    logger.warn(
      "Skipped search index catch-up: the product search index has no active version yet. Products are saved. Start the backend once to seed the index, then re-run this script if the storefront search is still empty."
    )
    return
  }

  logger.info(`Search index caught up for ${allProducts.length} product(s).`)
}
