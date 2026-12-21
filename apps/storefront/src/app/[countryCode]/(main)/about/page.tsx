import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { aboutPage } from "@modules/pages/content"
import { getRegionalAlternates } from "@lib/util/seo"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params

  return {
    title: aboutPage.title,
    description: aboutPage.description,
    alternates: await getRegionalAlternates(countryCode, "about"),
  }
}

export default function AboutPage() {
  return <ContentPage copy={aboutPage} />
}
