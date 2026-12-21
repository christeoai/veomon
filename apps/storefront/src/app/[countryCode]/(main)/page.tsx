import { Metadata } from "next"

import ProductGrid from "@modules/home/components/product-grid"
import Hero from "@modules/home/components/hero"
import CategoryGrid from "@modules/home/components/category-grid"
import Editorial from "@modules/home/components/editorial"
import Promises from "@modules/home/components/promises"
import { getCmsHomePage } from "@lib/data/cms"
import { listProducts } from "@lib/data/products"
import { getRegion, listRegions } from "@lib/data/regions"
import { toJsonLd } from "@lib/util/json-ld"
import { getRegionalAlternates } from "@lib/util/seo"
import { getSiteOrigin, STORE_NAME } from "@lib/util/site"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"
import CmsPageView from "@modules/cms/components/cms-page"
import { getCmsPageImage } from "@modules/cms/lib/blocks"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [cmsHome, alternates] = await Promise.all([
    getCmsHomePage(),
    getRegionalAlternates(countryCode),
  ])

  if (cmsHome) {
    const title = cmsHome.seo_title || cmsHome.title
    const description = cmsHome.seo_description ?? undefined
    const image = getCmsPageImage(cmsHome)

    return {
      title,
      description,
      alternates,
      robots: cmsHome.noindex ? { index: false, follow: true } : undefined,
      openGraph: {
        type: "website",
        title,
        description,
        url: alternates.canonical,
        ...(image ? { images: [image] } : {}),
      },
    }
  }

  return {
    description:
      "Gold-plated earrings, layered necklaces, stacking rings and slim bracelets. Designed in small batches, made to be worn every day.",
    alternates,
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  const cmsHome = await getCmsHomePage()
  if (cmsHome) {
    return <CmsPageView page={cmsHome} countryCode={countryCode} />
  }

  if (!region) {
    return null
  }

  const { response } = await listProducts({
    regionId: region.id,
    queryParams: { limit: 8, order: "-created_at" },
  })

  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const homeUrl = `${origin}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_NAME,
      url: origin,
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <Hero />
      <CategoryGrid />
      <ProductGrid products={response.products} region={region} />
      <Editorial />
      <Promises />
    </>
  )
}
