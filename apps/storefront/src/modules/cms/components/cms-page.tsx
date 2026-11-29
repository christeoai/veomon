import { CmsPage } from "@lib/data/cms"
import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import { Render } from "@puckeditor/core"
import { cmsConfig } from "../config"
import { parseIdList, type CmsRenderMetadata } from "../types"

type CmsBlockNode = { type: string; props: Record<string, unknown> }

/**
 * Walks the page tree. Slot content is stored inline as arrays of blocks on the
 * parent's props, so product bindings inside Sections and Columns are found too.
 */
const forEachBlock = (
  value: unknown,
  visit: (block: CmsBlockNode) => void
): void => {
  if (Array.isArray(value)) {
    value.forEach((entry) => forEachBlock(entry, visit))
    return
  }

  if (!value || typeof value !== "object") {
    return
  }

  const node = value as Record<string, unknown>
  if (
    typeof node.type === "string" &&
    node.props &&
    typeof node.props === "object"
  ) {
    visit(node as unknown as CmsBlockNode)
    forEachBlock(node.props, visit)
    return
  }

  Object.values(node).forEach((entry) => forEachBlock(entry, visit))
}

const collectProductIds = (page: CmsPage): string[] => {
  const ids: string[] = []
  forEachBlock(page.content_json?.content, (block) => {
    if (block.type === "ProductShowcase") {
      ids.push(...parseIdList(block.props.productIds))
    }
  })
  return ids
}

const collectCategoryIds = (page: CmsPage): string[] => {
  const ids: string[] = []
  forEachBlock(page.content_json?.content, (block) => {
    if (block.type !== "ProductShowcase") {
      return
    }

    const categoryId = String(block.props.categoryId ?? "").trim()
    if (categoryId) {
      ids.push(categoryId)
    }
  })
  return ids
}

/**
 * Resolves the products referenced by the page's blocks for the active region,
 * so prices and stock come from Medusa instead of the stored block JSON.
 */
export const resolveCmsMetadata = async (
  page: CmsPage,
  countryCode: string
): Promise<CmsRenderMetadata> => {
  const productIds = Array.from(new Set(collectProductIds(page)))
  const categoryIds = Array.from(new Set(collectCategoryIds(page)))

  const [byId, ...byCategory] = await Promise.all([
    productIds.length
      ? listProducts({
          countryCode,
          queryParams: { id: productIds, limit: 100 },
        }).then(({ response }) => response.products)
      : Promise.resolve<HttpTypes.StoreProduct[]>([]),
    ...categoryIds.map((categoryId) =>
      listProducts({
        countryCode,
        queryParams: { category_id: categoryId, limit: 12 },
      })
        .then(({ response }) => response.products)
        .catch(() => [] as HttpTypes.StoreProduct[])
    ),
  ])

  return {
    countryCode,
    products: byId,
    productsByCategory: categoryIds.reduce<Record<string, HttpTypes.StoreProduct[]>>(
      (acc, categoryId, index) => {
        acc[categoryId] = byCategory[index] ?? []
        return acc
      },
      {}
    ),
  }
}

export default async function CmsPageView({
  page,
  countryCode,
}: {
  page: CmsPage
  countryCode: string
}) {
  const metadata = await resolveCmsMetadata(page, countryCode)
  const data = (page.content_json ?? {
    content: [],
    root: {},
  }) as Parameters<typeof Render>[0]["data"]

  return (
    <div className="flex w-full flex-col">
      <Render config={cmsConfig} data={data} metadata={metadata} />
    </div>
  )
}
