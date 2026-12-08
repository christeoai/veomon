import { Metadata } from "next"

import { getStorePolicies } from "@lib/data/store-policies"
import ContentPage, {
  ContentParagraph,
  ContentSectionBlock,
} from "@modules/pages/components/content-page"
import { returnsPage } from "@modules/pages/content"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: returnsPage.title,
  description: returnsPage.description,
}

export default async function ReturnsPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const { current } = await getStorePolicies(countryCode)

  return (
    <ContentPage copy={returnsPage}>
      <ContentSectionBlock heading="Return window">
        {current ? (
          <>
            <ContentParagraph>
              You can return items within {current.returnWindowDays} days of
              delivery. Items are returned by mail.
            </ContentParagraph>
            <ContentParagraph>
              {current.freeReturns
                ? "Return shipping is free."
                : "Return shipping costs are paid by the customer."}
            </ContentParagraph>
          </>
        ) : (
          <ContentParagraph>
            Contact us with your order number and we will confirm the return
            window and address for your region.
          </ContentParagraph>
        )}
      </ContentSectionBlock>
    </ContentPage>
  )
}
