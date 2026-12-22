/**
 * Moves the United Kingdom into its own GBP region and mirrors the EUR prices
 * as GBP (same numeric amount). Shipping costs stay at 10 in every currency.
 *
 *   npx medusa exec ./src/scripts/setup-uk-region.ts
 *
 * Re-running is safe: existing regions, prices, and store currencies are
 * updated in place instead of duplicated.
 */
import {
  createRegionsWorkflow,
  updateProductVariantsWorkflow,
  updateRegionsWorkflow,
  updateShippingOptionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"

const UK_REGION_NAME = "United Kingdom"
const UK_COUNTRY = "gb"
const UK_CURRENCY = "gbp"
const SOURCE_CURRENCY = "eur"
const UK_SHIPPING_RATE = 10
const SEARCH_INGEST_CHUNK_SIZE = 25

// Price set rows returned by `listPriceSets` carry `price_list_id` at runtime,
// but the published DTO leaves that column out.
type PriceRow = {
  id: string
  currency_code?: string | null
  amount?: number | string | null
  price_list_id?: string | null
}

function asPriceRows(prices: unknown): PriceRow[] {
  return Array.isArray(prices) ? (prices as PriceRow[]) : []
}

/** Keeps every existing base price and adds or updates the GBP amount. */
function pricesWithGbp(prices: PriceRow[], gbpAmount: number) {
  const basePrices = prices.filter((price) => !price.price_list_id)
  const existingGbp = basePrices.find(
    (price) => price.currency_code === UK_CURRENCY
  )

  const mapped = basePrices.map((price) => ({
    id: price.id,
    currency_code: price.currency_code,
    amount:
      existingGbp && price.id === existingGbp.id
        ? gbpAmount
        : Number(price.amount),
  }))

  if (existingGbp) {
    return mapped
  }

  return [...mapped, { currency_code: UK_CURRENCY, amount: gbpAmount }]
}

function needsGbpPrice(prices: PriceRow[], gbpAmount: number) {
  const existingGbp = prices.find(
    (price) => price.currency_code === UK_CURRENCY && !price.price_list_id
  )
  return !existingGbp || Number(existingGbp.amount) !== gbpAmount
}

function isSearchIndexUnavailableError(error: unknown) {
  return (
    error instanceof MedusaError &&
    error.type === MedusaError.Types.NOT_FOUND &&
    error.message.includes("has no active version yet")
  )
}

export default async function setupUkRegion({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pricing = container.resolve(Modules.PRICING)

  // ---- Store currency ------------------------------------------------------

  const { data: stores } = await query.graph({
    entity: "store",
    fields: [
      "id",
      "supported_currencies.currency_code",
      "supported_currencies.is_default",
    ],
  })
  const store = stores[0]

  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "No store found. Run the initial data seed first."
    )
  }

  const currencies = (store.supported_currencies ?? []).map((currency) => ({
    currency_code: currency?.currency_code,
    is_default: Boolean(currency?.is_default),
  }))

  if (!currencies.some((currency) => currency.currency_code === UK_CURRENCY)) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          supported_currencies: [
            ...(currencies as { currency_code: string; is_default: boolean }[]),
            { currency_code: UK_CURRENCY, is_default: false },
          ],
        },
      },
    })
    logger.info(`Added ${UK_CURRENCY} to the store's supported currencies.`)
  }

  // ---- Regions -------------------------------------------------------------

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "metadata", "countries.iso_2"],
  })

  const europeCentral = regions.find((region) =>
    (region.countries ?? []).some(
      (country) => country?.iso_2?.toLowerCase() === UK_COUNTRY
    )
  )

  if (!europeCentral) {
    logger.info("No region currently owns gb. Skipping the country move.")
  }

  const { data: paymentProviders } = await query.graph({
    entity: "payment_provider",
    fields: ["id", "is_enabled"],
  })
  const providerIds = paymentProviders
    .filter((provider) => provider.is_enabled !== false)
    .map((provider) => provider.id)

  const ukRegion = regions.find(
    (region) =>
      region.currency_code === UK_CURRENCY &&
      (region.countries ?? []).some(
        (country) => country?.iso_2?.toLowerCase() === UK_COUNTRY
      )
  )

  const ukMetadata = {
    ...DEFAULT_REGION_STORE_POLICIES,
    shipping_rate: UK_SHIPPING_RATE,
  }

  // A country can belong to only one region, so gb has to leave the old
  // region before the UK region can claim it.
  if (europeCentral && europeCentral.id !== ukRegion?.id) {
    const remainingCountries = (europeCentral.countries ?? [])
      .map((country) => country?.iso_2?.toLowerCase())
      .filter((code): code is string => Boolean(code) && code !== UK_COUNTRY)

    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: europeCentral.id },
        update: { countries: remainingCountries },
      },
    })
    logger.info(
      `Removed ${UK_COUNTRY} from ${europeCentral.name}; countries: ${remainingCountries.join(", ")}.`
    )
  }

  if (!ukRegion) {
    await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: UK_REGION_NAME,
            currency_code: UK_CURRENCY,
            countries: [UK_COUNTRY],
            payment_providers: providerIds,
            automatic_taxes: true,
            is_tax_inclusive: true,
            metadata: ukMetadata,
          },
        ],
      },
    })
    logger.info(`Created region ${UK_REGION_NAME} (${UK_CURRENCY}).`)
  } else {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: ukRegion.id },
        update: {
          countries: [UK_COUNTRY],
          payment_providers: providerIds,
          metadata: ukMetadata,
        },
      },
    })
    logger.info(`Updated region ${ukRegion.name} (${UK_CURRENCY}).`)
  }

  // ---- Product variant prices ---------------------------------------------

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product_id", "product.title"],
  })
  const variantIds = variants.map((variant) => variant.id)
  const { data: variantPriceLinks } = variantIds.length
    ? await query.graph({
        entity: "product_variant_price_set",
        fields: ["variant_id", "price_set_id"],
        filters: { variant_id: variantIds },
      })
    : { data: [] }
  const priceSetByVariant = new Map(
    variantPriceLinks
      .filter((link) => variantIds.includes(link.variant_id))
      .map((link) => [link.variant_id, link.price_set_id])
  )

  const variantPriceSetIds = Array.from(priceSetByVariant.values()).filter(
    (id): id is string => Boolean(id)
  )
  const variantPriceSets = variantPriceSetIds.length
    ? await pricing.listPriceSets(
        { id: variantPriceSetIds },
        { relations: ["prices"], take: null }
      )
    : []
  const variantPriceSetById = new Map(
    variantPriceSets.map((priceSet) => [priceSet.id, priceSet])
  )

  let variantUpdates = 0
  for (const variant of variants) {
    const priceSetId = priceSetByVariant.get(variant.id)
    const prices = priceSetId
      ? asPriceRows(variantPriceSetById.get(priceSetId)?.prices)
      : []
    const eurPrice = prices.find(
      (price) => price.currency_code === SOURCE_CURRENCY && !price.price_list_id
    )

    if (!eurPrice) {
      logger.warn(
        `Skipped ${variant.product?.title ?? variant.id}: no ${SOURCE_CURRENCY} price.`
      )
      continue
    }

    const gbpAmount = Number(eurPrice.amount)
    if (!needsGbpPrice(prices, gbpAmount)) {
      continue
    }

    await updateProductVariantsWorkflow(container).run({
      input: {
        selector: { id: variant.id },
        update: { prices: pricesWithGbp(prices, gbpAmount) as never },
      },
    })
    variantUpdates++
  }
  logger.info(`Set GBP prices on ${variantUpdates} product variant(s).`)

  // ---- Shipping option prices ---------------------------------------------

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name"],
  })
  const shippingOptionIds = shippingOptions.map((option) => option.id)
  const { data: shippingPriceLinks } = shippingOptionIds.length
    ? await query.graph({
        entity: "shipping_option_price_set",
        fields: ["shipping_option_id", "price_set_id"],
        filters: { shipping_option_id: shippingOptionIds },
      })
    : { data: [] }
  const priceSetByShippingOption = new Map(
    shippingPriceLinks
      .filter((link) => shippingOptionIds.includes(link.shipping_option_id))
      .map((link) => [link.shipping_option_id, link.price_set_id])
  )
  const shippingPriceSetIds = Array.from(
    priceSetByShippingOption.values()
  ).filter((id): id is string => Boolean(id))
  const shippingPriceSets = shippingPriceSetIds.length
    ? await pricing.listPriceSets(
        { id: shippingPriceSetIds },
        { relations: ["prices"], take: null }
      )
    : []
  const shippingPriceSetById = new Map(
    shippingPriceSets.map((priceSet) => [priceSet.id, priceSet])
  )

  const shippingOptionUpdates: {
    id: string
    price_type: "flat"
    prices: ReturnType<typeof pricesWithGbp>
  }[] = []

  for (const option of shippingOptions) {
    const priceSetId = priceSetByShippingOption.get(option.id)
    const prices = priceSetId
      ? asPriceRows(shippingPriceSetById.get(priceSetId)?.prices)
      : []

    if (!needsGbpPrice(prices, UK_SHIPPING_RATE)) {
      continue
    }

    shippingOptionUpdates.push({
      id: option.id,
      price_type: "flat",
      prices: pricesWithGbp(prices, UK_SHIPPING_RATE),
    })
  }

  if (shippingOptionUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: shippingOptionUpdates as never,
    })
  }
  logger.info(
    `Set GBP prices on ${shippingOptionUpdates.length} shipping option(s).`
  )

  // ---- Search index --------------------------------------------------------

  const search = container.resolve(Modules.SEARCH)
  const { data: allProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
  })

  try {
    for (
      let start = 0;
      start < allProducts.length;
      start += SEARCH_INGEST_CHUNK_SIZE
    ) {
      const chunk = allProducts.slice(start, start + SEARCH_INGEST_CHUNK_SIZE)
      await search.ingest({
        name: "product.created",
        data: chunk.map((product) => ({ id: product.id })),
      } as never)
    }
    logger.info(`Search index caught up for ${allProducts.length} product(s).`)
  } catch (error) {
    if (!isSearchIndexUnavailableError(error)) {
      throw error
    }
    logger.warn(
      "Skipped search index catch-up: the product search index has no active version yet. Restart the backend, then re-run this script."
    )
  }
}
