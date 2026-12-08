import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { contactPage } from "@modules/pages/content"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: contactPage.title,
  description: contactPage.description,
}

export default function ContactPage() {
  return <ContentPage copy={contactPage} />
}
