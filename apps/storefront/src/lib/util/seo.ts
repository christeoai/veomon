import "server-only"
import { listRegions } from "@lib/data/regions"
import {
  getDefaultCountryCode,
  getSiteOrigin,
  listCountryCodes,
  type RegionLike,
} from "./site"

type RegionalAlternates = {
  canonical: string
  languages: Record<string, string>
}

/**
 * Builds the canonical URL and hreflang map for one store path. Every country
 * gets its own URL, and x-default points at the default region so pages that
 * are missing in one language fall back to a real URL.
 */
export const buildRegionalAlternates = ({
  origin,
  regions,
  countryCode,
  path = "",
}: {
  origin: string
  regions: RegionLike[]
  countryCode: string
  path?: string
}): RegionalAlternates => {
  const cleanPath = path.replace(/^\/+|\/+$/g, "")
  const urlFor = (code: string) =>
    [origin, code, cleanPath].filter(Boolean).join("/")
  const defaultCountry = getDefaultCountryCode(regions) ?? countryCode

  return {
    canonical: urlFor(countryCode),
    languages: {
      ...Object.fromEntries(
        listCountryCodes(regions).map((code) => [
          `en-${code.toUpperCase()}`,
          urlFor(code),
        ])
      ),
      "x-default": urlFor(defaultCountry),
    },
  }
}

export const getRegionalAlternates = async (
  countryCode: string,
  path = ""
): Promise<RegionalAlternates> => {
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])

  return buildRegionalAlternates({ origin, regions, countryCode, path })
}
