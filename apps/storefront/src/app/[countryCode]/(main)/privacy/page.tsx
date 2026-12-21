import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { privacyPage } from "@modules/pages/content"
import { getRegionalAlternates } from "@lib/util/seo"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params

  return {
    title: privacyPage.title,
    description: privacyPage.description,
    alternates: await getRegionalAlternates(countryCode, "privacy"),
  }
}

export default function PrivacyPage() {
  return <ContentPage copy={privacyPage} />
}
