import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { faqPage } from "@modules/pages/content"
import { getRegionalAlternates } from "@lib/util/seo"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params

  return {
    title: faqPage.title,
    description: faqPage.description,
    alternates: await getRegionalAlternates(countryCode, "faq"),
  }
}

export default function FaqPage() {
  return (
    <ContentPage copy={faqPage}>
      <div className="flex flex-col border-y border-ui-border-base">
        {faqPage.entries.map((entry) => (
          <details
            key={entry.question}
            className="group border-b border-ui-border-base py-5 last:border-b-0"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-x-4 txt-medium-plus text-ui-fg-base [&::-webkit-details-marker]:hidden">
              {entry.question}
              <span
                aria-hidden
                className="text-ui-fg-muted transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="mt-3 txt-medium text-ui-fg-subtle">{entry.answer}</p>
          </details>
        ))}
      </div>
    </ContentPage>
  )
}
