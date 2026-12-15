import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

// Overrides the digital-downloads plugin GET handler for this path. The plugin
// lists every config and the admin dashboard cannot act on configs whose Medusa
// product was deleted (they carry metadata.orphaned_at). Excluding them here,
// inside the query, keeps the count and every page correct.

const ORPHAN_SCAN_SIZE = 500
const LIST_RELATIONS = ["releases", "releases.assets", "license_policy"]
const DEFAULT_PAGE_LIMIT = 20
const MAX_PAGE_LIMIT = 100

// Response projection for the admin list.
//
// Shape reference: @makecrypto/medusa-plugin-digital-downloads 0.4.0, file
// .medusa/server/src/api/lib/admin-handlers.js (adminProductConfig and
// adminRelease). The list UI that reads it is bundled in the same package at
// .medusa/server/src/admin/index.js (the configs table and the page table).
//
// Only the fields that the admin list reads are returned:
//   id, title                 - row key, name, link target
//   status                    - status badge
//   delivery_type             - delivery column
//   variant_ids               - variant count column
//   product_title, product_id - subtitle under the title
//   license_policy            - badge: name, strategy or type
//   active_release, active_release_id, releases - release column
//   updated_at                - date column
//
// The plugin returned whole rows and removed secret-looking keys by regex.
// An explicit allowlist removes secrets by construction, so no redaction pass
// is needed. When the plugin version changes, check this list against the
// files named above.
type AdminRelease = {
  id?: unknown
  version?: unknown
  assets?: unknown
}

type AdminProductConfig = {
  id?: unknown
  title?: unknown
  status?: unknown
  delivery_type?: unknown
  variant_ids: unknown[]
  product_title?: unknown
  product_id?: unknown
  license_policy?: {
    name?: unknown
    strategy?: unknown
    type?: unknown
  }
  active_release_id?: unknown
  active_release?: AdminRelease
  releases: AdminRelease[]
  updated_at?: unknown
}

type ListQuery = {
  limit: number
  offset: number
  order?: string
  q?: string
  product_id?: string
  variant_id?: string
  status?: string
  delivery_type?: string
}

type DigitalDownloadsModule = {
  listDigitalProducts: (
    filters: Record<string, unknown>,
    config: Record<string, unknown>
  ) => Promise<unknown>
  listAndCountDigitalProducts: (
    filters: Record<string, unknown>,
    config: Record<string, unknown>
  ) => Promise<unknown>
}

type ProductModule = {
  listProductVariants: (
    filters: Record<string, unknown>,
    config: Record<string, unknown>
  ) => Promise<{ id?: unknown }[]>
}

type LinkModule = {
  list: (filters: Record<string, unknown>, config: Record<string, unknown>) => Promise<
    { digital_product_id?: unknown }[]
  >
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function adminRelease(value: unknown): AdminRelease {
  const source = record(value)
  return {
    id: source.id,
    version: source.version,
    assets: Array.isArray(source.assets)
      ? source.assets.map((asset) => ({ id: record(asset).id }))
      : undefined,
  }
}

function adminProductConfig(value: unknown): AdminProductConfig {
  const source = record(value)
  const metadata = record(source.metadata)
  const releaseRows = Array.isArray(source.releases) ? source.releases : []
  const releases = releaseRows.map(adminRelease)
  const variantIds = Array.isArray(source.variant_ids)
    ? source.variant_ids
    : Array.isArray(metadata.variant_ids)
      ? metadata.variant_ids
      : []
  const activeReleaseId = source.active_release_id ?? metadata.active_release_id
  const activeRow =
    source.active_release ??
    releaseRows.find(
      (release) =>
        record(release).id === activeReleaseId ||
        record(release).is_current === true
    )
  const activeRelease = activeRow ? adminRelease(activeRow) : undefined
  const policy = record(source.license_policy)
  const hasPolicy =
    !!source.license_policy &&
    typeof source.license_policy === "object" &&
    !Array.isArray(source.license_policy)
  const result: AdminProductConfig = {
    id: source.id,
    title: source.title,
    status: source.status,
    delivery_type: source.delivery_type,
    variant_ids: variantIds,
    product_title: source.product_title ?? source.title,
    product_id:
      source.product_id ??
      source.medusa_product_id ??
      metadata.medusa_product_id,
    active_release_id: activeReleaseId ?? activeRelease?.id,
    active_release: activeRelease,
    releases,
    updated_at: source.updated_at,
  }
  if (hasPolicy) {
    result.license_policy = {
      name: policy.name,
      strategy: policy.strategy,
      type: policy.type,
    }
  }
  return result
}

function adminProductConfigs(values: unknown[]): AdminProductConfig[] {
  return values.map(adminProductConfig)
}

function queryOf(req: MedusaRequest): ListQuery {
  const validated = record(req.validatedQuery)
  const source = Object.keys(validated).length ? validated : record(req.query)
  const limit = Number(source.limit ?? DEFAULT_PAGE_LIMIT)
  const offset = Number(source.offset ?? 0)
  const query: ListQuery = {
    limit: Math.min(Math.max(Number.isFinite(limit) ? limit : 0, 1), MAX_PAGE_LIMIT),
    offset: Number.isFinite(offset) && offset > 0 ? offset : 0,
  }
  if (typeof source.order === "string") {
    query.order = source.order
  }
  if (typeof source.q === "string") {
    query.q = source.q
  }
  if (typeof source.product_id === "string") {
    query.product_id = source.product_id
  }
  if (typeof source.variant_id === "string") {
    query.variant_id = source.variant_id
  }
  if (typeof source.status === "string") {
    query.status = source.status
  }
  if (typeof source.delivery_type === "string") {
    query.delivery_type = source.delivery_type
  }
  return query
}

function filtersOf(query: ListQuery): Record<string, unknown> {
  const filters: Record<string, unknown> = {}
  if (query.q !== undefined) {
    filters.q = query.q
  }
  if (query.status !== undefined) {
    filters.status = query.status
  }
  if (query.delivery_type !== undefined) {
    filters.delivery_type = query.delivery_type
  }
  return filters
}

function orderOf(order?: string): Record<string, "ASC" | "DESC"> | undefined {
  if (!order) {
    return undefined
  }
  const entries = order
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => /^-?[A-Za-z][A-Za-z0-9_]*$/.test(entry))
  if (!entries.length) {
    return undefined
  }
  return Object.fromEntries(
    entries.map((entry) => [
      entry.replace(/^-/, ""),
      entry.startsWith("-") ? ("DESC" as const) : ("ASC" as const),
    ])
  )
}

async function orphanedDigitalProductIds(
  service: DigitalDownloadsModule
): Promise<string[]> {
  const ids: string[] = []
  for (let skip = 0; ; skip += ORPHAN_SCAN_SIZE) {
    const result = await service.listDigitalProducts(
      {},
      { select: ["id", "metadata"], skip, take: ORPHAN_SCAN_SIZE }
    )
    const rows = Array.isArray(result)
      ? Array.isArray(result[0])
        ? (result[0] as unknown[])
        : (result as unknown[])
      : []
    for (const row of rows) {
      const value = record(row)
      const metadata = record(value.metadata)
      if (metadata.orphaned_at && typeof value.id === "string") {
        ids.push(value.id)
      }
    }
    if (rows.length < ORPHAN_SCAN_SIZE) {
      break
    }
  }
  return ids
}

async function linkedDigitalProductIds(
  req: MedusaRequest,
  query: ListQuery
): Promise<string[] | undefined> {
  if (!query.product_id && !query.variant_id) {
    return undefined
  }

  let variantIds: string[]
  if (query.product_id) {
    const productService = req.scope.resolve(
      Modules.PRODUCT
    ) as unknown as ProductModule
    const variants = await productService.listProductVariants(
      {
        product_id: query.product_id,
        ...(query.variant_id ? { id: query.variant_id } : {}),
      },
      { select: ["id"], take: 10_000 }
    )
    variantIds = variants
      .map((variant) => variant.id)
      .filter((id): id is string => typeof id === "string")
  } else {
    variantIds = [query.variant_id as string]
  }

  if (!variantIds.length) {
    return []
  }

  const link = req.scope.resolve(ContainerRegistrationKeys.LINK) as unknown as {
    getLinkModule: (
      moduleA: string,
      keyA: string,
      moduleB: string,
      keyB: string
    ) => LinkModule
  }
  const linkService = link.getLinkModule(
    Modules.PRODUCT,
    "product_variant_id",
    "digitalDownloads",
    "digital_product_id"
  )
  const links = await linkService.list(
    { product_variant_id: variantIds },
    { take: 10_000 }
  )
  return [
    ...new Set(
      links
        .map((entry) => entry.digital_product_id)
        .filter((id): id is string => typeof id === "string")
    ),
  ]
}

function itemsOf(result: unknown): { items: unknown[]; count: number } {
  if (Array.isArray(result)) {
    const items = Array.isArray(result[0])
      ? (result[0] as unknown[])
      : (result as unknown[])
    return {
      items,
      count: typeof result[1] === "number" ? result[1] : items.length,
    }
  }

  const source = record(result)
  const items = Array.isArray(source.items)
    ? (source.items as unknown[])
    : Array.isArray(source.product_configs)
      ? (source.product_configs as unknown[])
      : []
  const count =
    typeof source.count === "number" ? source.count : items.length
  return { items, count }
}

function emptyPage(res: MedusaResponse, query: ListQuery) {
  res.json({
    product_configs: [],
    count: 0,
    limit: query.limit,
    offset: query.offset,
  })
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(
    "digitalDownloads"
  ) as unknown as DigitalDownloadsModule
  const query = queryOf(req)
  const filters = filtersOf(query)
  const linkedIds = await linkedDigitalProductIds(req, query)
  const orphanedIds = await orphanedDigitalProductIds(service)

  if (linkedIds) {
    const visibleIds = linkedIds.filter((id) => !orphanedIds.includes(id))
    if (!visibleIds.length) {
      return emptyPage(res, query)
    }
    filters.id = visibleIds
  } else if (orphanedIds.length) {
    filters.id = { $nin: orphanedIds }
  }

  const order = orderOf(query.order)
  const result = await service.listAndCountDigitalProducts(filters, {
    skip: query.offset,
    take: query.limit,
    relations: LIST_RELATIONS,
    ...(order ? { order } : {}),
  })
  const page = itemsOf(result)

  res.json({
    product_configs: adminProductConfigs(page.items),
    count: page.count,
    limit: query.limit,
    offset: query.offset,
  })
}
