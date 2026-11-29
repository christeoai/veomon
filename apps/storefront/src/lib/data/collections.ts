"use server"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { COLLECTIONS_CACHE } from "./cache"

export const retrieveCollection = async (id: string) =>
  await sdk.client
    .fetch<{ collection: HttpTypes.StoreCollection }>(
      `/store/collections/${id}`,
      {
        ...COLLECTIONS_CACHE,
      }
    )
    .then(({ collection }) => collection)

export const listCollections = async (
  queryParams: Record<string, string> = {}
): Promise<{ collections: HttpTypes.StoreCollection[]; count: number }> => {
  queryParams.limit = queryParams.limit || "100"
  queryParams.offset = queryParams.offset || "0"

  return await sdk.client
    .fetch<{ collections: HttpTypes.StoreCollection[]; count: number }>(
      "/store/collections",
      {
        query: queryParams,
        ...COLLECTIONS_CACHE,
      }
    )
    .then(({ collections }) => ({ collections, count: collections.length }))
}

export const getCollectionByHandle = async (
  handle: string
): Promise<HttpTypes.StoreCollection | null> =>
  await sdk.client
    .fetch<HttpTypes.StoreCollectionListResponse>(`/store/collections`, {
      query: { handle, fields: "*products" },
      ...COLLECTIONS_CACHE,
    })
    .then(({ collections }) => collections[0] || null)
