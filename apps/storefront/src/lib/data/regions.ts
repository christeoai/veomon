"use server"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { PUBLIC_CONTENT_CACHE } from "./cache"

export const listRegions = async () =>
  await sdk.client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      ...PUBLIC_CONTENT_CACHE,
    })
    .then(({ regions }) => regions)

export const retrieveRegion = async (id: string) =>
  await sdk.client
    .fetch<{ region: HttpTypes.StoreRegion }>(`/store/regions/${id}`, {
      method: "GET",
      ...PUBLIC_CONTENT_CACHE,
    })
    .then(({ region }) => region)

/**
 * Resolves the region a country belongs to. The country map is built per call
 * instead of being memoized at module level: a process-wide map outlives the
 * cache window, so a renamed region or a newly added country would stay frozen
 * for the lifetime of the server. `listRegions` is cached for a minute, so the
 * lookup it feeds is only a small in-memory scan.
 */
export const getRegion = async (countryCode: string) => {
  const regions = await listRegions()

  if (!regions) {
    return null
  }

  const target = countryCode || "us"

  return (
    regions.find((region) =>
      region.countries?.some((country) => country?.iso_2 === target)
    ) ?? null
  )
}
