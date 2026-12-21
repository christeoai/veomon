import { getCmsPage } from "@lib/data/cms"
import { getRegion } from "@lib/data/regions"
import { getRegionalAlternates } from "@lib/util/seo"
import { STORE_NAME } from "@lib/util/site"
import CmsPageView from "@modules/cms/components/cms-page"
import { getCmsPageImage } from "@modules/cms/lib/blocks"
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

  const alternates = await getRegionalAlternates(
    countryCode,
    `p/${page.slug}`
  )
  const title = page.seo_title || page.title
  const description =
    page.seo_description || `${page.title} | ${STORE_NAME}`
  const image = getCmsPageImage(page)

  return {
    title,
    description,
    alternates,
    robots: page.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      title,
      description,
      url: alternates.canonical,
      ...(image ? { images: [image] } : {}),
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
