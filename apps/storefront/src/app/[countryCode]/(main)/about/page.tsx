import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { aboutPage } from "@modules/pages/content"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: aboutPage.title,
  description: aboutPage.description,
}

export default function AboutPage() {
  return <ContentPage copy={aboutPage} />
}
