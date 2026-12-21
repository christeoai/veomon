import { sdk } from "@lib/config"
import { listBlogPosts } from "@lib/data/blog"
import { listCmsPages } from "@lib/data/cms"
import { listRegions } from "@lib/data/regions"
import { buildRegionalAlternates } from "@lib/util/seo"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import type { MetadataRoute } from "next"

const STATIC_PATHS = [
  "",
  "store",
  "blog",
  "shipping",
  "returns",
  "terms",
  "privacy",
  "contact",
  "about",
  "faq",
]
const PAGE_SIZE = 200

type Page<T> = { items: T[]; count: number }
type DateValue = string | Date | null | undefined

const toDate = (value: DateValue) => (value ? new Date(value) : undefined)

async function listAll<T>(fetchPage: (offset: number) => Promise<Page<T>>) {
  const all: T[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { items, count } = await fetchPage(offset)
    all.push(...items)
    if (!items.length || offset + PAGE_SIZE >= count) {
      return all
    }
  }
}

type Entry = { handle?: string | null; updated_at?: DateValue }

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const query = { fields: "handle,updated_at", limit: PAGE_SIZE }

  const [origin, regions, products, categories, collections, blogPosts, cmsPages] =
    await Promise.all([
      getSiteOrigin(),
      listRegions(),
      listAll<Entry>((offset) =>
        sdk.store.product
          .list({ ...query, offset })
          .then((res) => ({ items: res.products, count: res.count }))
      ),
      listAll<Entry>((offset) =>
        sdk.store.category
          .list({ ...query, offset })
          .then((res) => ({ items: res.product_categories, count: res.count }))
      ),
      listAll<Entry>((offset) =>
        sdk.store.collection
          .list({ ...query, offset })
          .then((res) => ({ items: res.collections, count: res.count }))
      ),
      listAll<{ slug?: string | null; published_at?: DateValue; created_at?: DateValue }>(
        (offset) =>
          listBlogPosts({ limit: PAGE_SIZE, offset }).then((res) => ({
            items: res.posts,
            count: res.count,
          }))
      ),
      listCmsPages(),
    ])

  return listCountryCodes(regions).flatMap((countryCode) => {
    const base = `${origin}/${countryCode}`
    const localized = (path: string, lastModified?: Date) => ({
      url: path ? `${base}/${path}` : base,
      lastModified,
      alternates: {
        languages: buildRegionalAlternates({
          origin,
          regions,
          countryCode,
          path,
        }).languages,
      },
    })
    const handleEntries = (prefix: string, items: Entry[]) =>
      items
        .filter((item) => item.handle)
        .map((item) =>
          localized(`${prefix}/${item.handle}`, toDate(item.updated_at))
        )

    return [
      ...STATIC_PATHS.map((path) => localized(path)),
      ...handleEntries("products", products),
      ...handleEntries("categories", categories),
      ...handleEntries("collections", collections),
      ...blogPosts.flatMap((post) =>
        post.slug
          ? [
              localized(
                `blog/${post.slug}`,
                toDate(post.published_at ?? post.created_at)
              ),
            ]
          : []
      ),
      ...cmsPages.flatMap((page) =>
        page.slug && page.slug !== "home" && !page.noindex
          ? [
              localized(
                `p/${page.slug}`,
                toDate(page.updated_at ?? page.published_at)
              ),
            ]
          : []
      ),
    ]
  })
}
