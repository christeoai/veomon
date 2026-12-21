import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCollectionByHandle } from "@lib/data/collections"
import CollectionTemplate from "@modules/collections/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { parseOptionValueIds } from "@lib/util/product-option-filters"
import { getRegionalAlternates } from "@lib/util/seo"
import { STORE_NAME } from "@lib/util/site"

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<
    Record<string, string | string[] | undefined> & {
      page?: string
      sortBy?: SortOptions
      optionValueIds?: string | string[]
    }
  >
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  const description = `Shop the ${collection.title} collection at ${STORE_NAME}.`
  const alternates = await getRegionalAlternates(
    params.countryCode,
    `collections/${params.handle}`
  )
  const image = collection.products?.find(
    (product) => product.thumbnail
  )?.thumbnail

  return {
    title: collection.title,
    description,
    alternates,
    openGraph: {
      type: "website",
      title: `${collection.title} | ${STORE_NAME}`,
      description,
      url: alternates.canonical,
      ...(image ? { images: [image] } : {}),
    },
  }
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams
  const optionValueIds = parseOptionValueIds(searchParams)

  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  return (
    <CollectionTemplate
      collection={collection}
      page={page}
      sortBy={sortBy}
      countryCode={params.countryCode}
      optionValueIds={optionValueIds}
    />
  )
}
