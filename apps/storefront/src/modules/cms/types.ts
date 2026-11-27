import { HttpTypes } from "@medusajs/types"

export type CmsRenderMetadata = {
  countryCode: string
  products: HttpTypes.StoreProduct[]
  productsByCategory: Record<string, HttpTypes.StoreProduct[]>
}

export const EMPTY_CMS_METADATA: CmsRenderMetadata = {
  countryCode: "",
  products: [],
  productsByCategory: {},
}

export const parseIdList = (value?: unknown): string[] =>
  String(value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
