import { getCmsPage } from "@lib/data/cms"
import { getRegion } from "@lib/data/regions"
import { getSiteOrigin, STORE_NAME } from "@lib/util/site"
import CmsPageView from "@modules/cms/components/cms-page"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ countryCode: string; slug: string }>
}

export const dynamic = "force-dynamic"

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode, slug } = await props.params
  const page = await getCmsPage(slug)

  if (!page) {
    return { title: "Page not found" }
  }

  const origin = await getSiteOrigin()
  const url = `${origin}/${countryCode}/p/${page.slug}`
  const title = page.seo_title || page.title
  const description =
    page.seo_description || `${page.title} | ${STORE_NAME}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description,
      url,
    },
  }
}

export default async function CmsPageRoute(props: Props) {
  const { countryCode, slug } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  const page = await getCmsPage(slug)
  if (!page) {
    notFound()
  }

  return <CmsPageView page={page} countryCode={countryCode} />
}
