import { Metadata } from "next"

import ContentPage from "@modules/pages/components/content-page"
import { faqPage } from "@modules/pages/content"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: faqPage.title,
  description: faqPage.description,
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
