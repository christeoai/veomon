import { getBaseURL } from "@lib/util/env"
import { GUEST_ACCESS_EARLY_SCRIPT } from "@lib/util/guest-access-token"
import CookieConsentBanner from "@modules/layout/components/cookie-consent"
import { STORE_NAME } from "@lib/util/site"
import { Metadata } from "next"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: "Demo Store — Fine everyday jewellery",
    template: `%s | ${STORE_NAME}`,
  },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light">
      <head>
        {/* First thing in the document: a guest download link carries its
         * capability in the fragment, and this strips it before any other
         * script can read location.hash. It no-ops on every other page. */}
        <script
          dangerouslySetInnerHTML={{ __html: GUEST_ACCESS_EARLY_SCRIPT }}
        />
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body>
        <main className="relative">{props.children}</main>
        <CookieConsentBanner />
      </body>
    </html>
  )
}
