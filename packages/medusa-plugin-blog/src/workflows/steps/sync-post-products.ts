import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createStep,
  StepResponse,
} from "@medusajs/framework/workflows-sdk"
import type { MedusaContainer } from "@medusajs/framework/types"
import postProductLink from "../../links/post-product"

type SyncPostProductsInput = {
  postId: string
  productIds: string[]
}

type SyncPostProductsCompensation = {
  postId: string
  productIds: string[]
}

const listLinkedProductIds = async (
  container: MedusaContainer,
  postId: string
): Promise<string[]> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await (
    query.graph as (params: Record<string, unknown>) => Promise<{
      data: Record<string, unknown>[]
    }>
  )({
    entity: postProductLink.entryPoint,
    fields: ["blog_post_id", "product_id"],
    filters: { blog_post_id: postId },
  })

  return (data as { product_id?: string }[])
    .map((link) => link.product_id)
    .filter((id): id is string => Boolean(id))
}

const syncLinks = async (
  container: MedusaContainer,
  postId: string,
  productIds: string[]
) => {
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const current = await listLinkedProductIds(container, postId)
  const target = Array.from(new Set(productIds))

  for (const productId of current) {
    if (target.includes(productId)) {
      continue
    }

    await link.dismiss({
      blog: { blog_post_id: postId },
      [Modules.PRODUCT]: { product_id: productId },
    })
  }

  for (const productId of target) {
    if (current.includes(productId)) {
      continue
    }

    await link.create({
      blog: { blog_post_id: postId },
      [Modules.PRODUCT]: { product_id: productId },
    })
  }
}

export const syncPostProductsStep = createStep(
  "sync-post-products",
  async (input: SyncPostProductsInput, { container }) => {
    const previous = await listLinkedProductIds(container, input.postId)
    await syncLinks(container, input.postId, input.productIds ?? [])

    return new StepResponse<SyncPostProductsCompensation, SyncPostProductsCompensation>(
      { postId: input.postId, productIds: input.productIds ?? [] },
      { postId: input.postId, productIds: previous }
    )
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return
    }

    await syncLinks(container, compensation.postId, compensation.productIds)
  }
)
