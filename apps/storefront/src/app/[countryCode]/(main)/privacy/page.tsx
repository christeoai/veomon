import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { privacyPage } from "@modules/pages/content"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: privacyPage.title,
  description: privacyPage.description,
}

export default function PrivacyPage() {
  return <ContentPage copy={privacyPage} />
}
