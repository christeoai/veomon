import { readFileSync } from "fs"
import { join } from "path"

/**
 * The storefront silently drops a tag its allowlist does not know, so a
 * misspelled or renamed tag on the plugin or backend side would stop purging
 * with no error anywhere. The three lists cannot import each other (separate
 * apps, separate bundles), so this test reads the sources and pins them
 * together; renaming a tag in any one of them now fails here instead of
 * failing quietly in production.
 */
const readSource = (relativePath: string): string => {
  try {
    return readFileSync(join(__dirname, relativePath), "utf8")
  } catch {
    throw new Error(
      `cannot read ${relativePath}: the tag contract spans the whole monorepo`
    )
  }
}

const stringConstant = (source: string, name: string): string => {
  const match = source.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]+)"`))

  if (!match) {
    throw new Error(`no string constant ${name}`)
  }

  return match[1]
}

const constObject = (source: string, name: string): Record<string, string> => {
  const block = source.match(
    new RegExp(`${name}\\s*=\\s*\\{([\\s\\S]*?)\\}\\s*as const`)
  )

  if (!block) {
    throw new Error(`no const object ${name}`)
  }

  const entries = Array.from(block[1].matchAll(/(\w+):\s*"([^"]+)"/g))

  if (!entries.length) {
    throw new Error(`no entries in ${name}`)
  }

  return Object.fromEntries(entries.map(([, key, value]) => [key, value]))
}

const setIdentifiers = (source: string, name: string): string[] => {
  const block = source.match(
    new RegExp(`${name}\\s*=\\s*new Set\\(\\[([\\s\\S]*?)\\]\\)`)
  )

  if (!block) {
    throw new Error(`no Set ${name}`)
  }

  return Array.from(block[1].matchAll(/\b([A-Z][A-Z0-9_]*)\b/g)).map(
    ([, identifier]) => identifier
  )
}

describe("storefront cache tag contract", () => {
  const cacheSource = readSource("../../../../storefront/src/lib/data/cache.ts")
  const layoutTypesSource = readSource(
    "../../../../storefront/src/modules/layout/types.ts"
  )
  const revalidateRouteSource = readSource(
    "../../../../storefront/src/app/api/revalidate/route.ts"
  )
  const pluginTagsSource = readSource(
    "../../../../../packages/medusa-plugin-cms/src/lib/cache-tags.ts"
  )
  const subscriberSource = readSource("../catalogue-revalidate.ts")

  // The storefront is the authority: its constants are what tagged reads use
  // and what the purge route must accept.
  const storefrontTags = {
    CMS_LAYOUT_CACHE_TAG: stringConstant(
      layoutTypesSource,
      "SITE_LAYOUT_CACHE_TAG"
    ),
    CMS_PAGES_CACHE_TAG: stringConstant(cacheSource, "CMS_PAGES_CACHE_TAG"),
    PRODUCTS_CACHE_TAG: stringConstant(cacheSource, "PRODUCTS_CACHE_TAG"),
    CATEGORIES_CACHE_TAG: stringConstant(cacheSource, "CATEGORIES_CACHE_TAG"),
    COLLECTIONS_CACHE_TAG: stringConstant(cacheSource, "COLLECTIONS_CACHE_TAG"),
  }

  it("purges from the CMS plugin with the storefront tags", () => {
    expect(constObject(pluginTagsSource, "CACHE_TAGS")).toEqual({
      layout: storefrontTags.CMS_LAYOUT_CACHE_TAG,
      pages: storefrontTags.CMS_PAGES_CACHE_TAG,
      products: storefrontTags.PRODUCTS_CACHE_TAG,
      categories: storefrontTags.CATEGORIES_CACHE_TAG,
      collections: storefrontTags.COLLECTIONS_CACHE_TAG,
    })
  })

  it("allowlists exactly the storefront tag constants in /api/revalidate", () => {
    expect(setIdentifiers(revalidateRouteSource, "ALLOWED_TAGS").sort()).toEqual(
      Object.keys(storefrontTags).sort()
    )
  })

  it("maps the catalogue domains of the subscriber to the storefront tags", () => {
    expect(constObject(subscriberSource, "TAG_BY_DOMAIN")).toEqual({
      product: storefrontTags.PRODUCTS_CACHE_TAG,
      category: storefrontTags.CATEGORIES_CACHE_TAG,
      collection: storefrontTags.COLLECTIONS_CACHE_TAG,
    })
  })
})
