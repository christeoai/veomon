import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { termsPage } from "@modules/pages/content"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: termsPage.title,
  description: termsPage.description,
}

export default function TermsPage() {
  return <ContentPage copy={termsPage} />
}
