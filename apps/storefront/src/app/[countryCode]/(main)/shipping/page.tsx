import { Metadata } from "next"

import { getStorePolicies } from "@lib/data/store-policies"
import ContentPage, {
  ContentParagraph,
  ContentSectionBlock,
} from "@modules/pages/components/content-page"
import { shippingPage } from "@modules/pages/content"
import { ShippingSummary } from "@modules/policies/templates"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: shippingPage.title,
  description: shippingPage.description,
}

export default async function ShippingPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const { current, currencyCode } = await getStorePolicies(countryCode)

  return (
    <ContentPage copy={shippingPage}>
      <ContentSectionBlock heading="Rates for your region">
        {current ? (
          <>
            <ShippingSummary policies={current} currencyCode={currencyCode} />
            <ContentParagraph>
              Available shipping methods and final costs are shown at checkout.
            </ContentParagraph>
          </>
        ) : (
          <ContentParagraph>
            Shipping rates for this region are shown at checkout. Contact us if
            you would like a quote before ordering.
          </ContentParagraph>
        )}
      </ContentSectionBlock>
    </ContentPage>
  )
}
