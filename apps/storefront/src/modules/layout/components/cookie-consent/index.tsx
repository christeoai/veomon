"use client"

import {
  COOKIE_CONSENT_SERVER_SNAPSHOT,
  getCookieConsentSnapshot,
  parseCookieConsent,
  saveCookieConsent,
  subscribeToCookieConsent,
  subscribeToCookieConsentReopen,
} from "@lib/util/cookie-consent"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  Button,
  Checkbox,
  Label,
  Text,
} from "@modules/common/components/ui"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"

/**
 * Fixed, non-blocking consent banner. It overlays the bottom edge of the page
 * and adds matching body padding, so no content stays hidden or unreachable.
 * The choice is kept in localStorage together with a timestamp.
 */
export default function CookieConsentBanner() {
  const rawConsent = useSyncExternalStore(
    subscribeToCookieConsent,
    getCookieConsentSnapshot,
    () => COOKIE_CONSENT_SERVER_SNAPSHOT
  )
  const consent =
    rawConsent === COOKIE_CONSENT_SERVER_SNAPSHOT
      ? undefined
      : parseCookieConsent(rawConsent)

  const [isDismissed, setIsDismissed] = useState(false)
  const [isReopened, setIsReopened] = useState(false)
  const [showPreferences, setShowPreferences] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const bannerRef = useRef<HTMLDivElement>(null)

  const isVisible = (consent === null || isReopened) && !isDismissed

  // The footer link reopens the banner with the saved choice already checked.
  useEffect(() => {
    return subscribeToCookieConsentReopen(() => {
      const saved = parseCookieConsent(getCookieConsentSnapshot())

      setAnalytics(saved?.analytics ?? false)
      setMarketing(saved?.marketing ?? false)
      setShowPreferences(true)
      setIsReopened(true)
      setIsDismissed(false)
    })
  }, [])

  // Match the body padding to the rendered banner height. The effect runs
  // again when the preferences panel opens or closes, so the padding follows
  // the new height without relying on ResizeObserver. A second frame pass
  // catches late layout, and window resizes are handled by the listener.
  useEffect(() => {
    if (!isVisible) {
      document.body.style.paddingBottom = ""
      return
    }

    const applyPadding = () => {
      const banner = bannerRef.current

      if (banner) {
        document.body.style.paddingBottom = `${banner.offsetHeight}px`
      }
    }

    applyPadding()

    const firstFrame = window.requestAnimationFrame(() => {
      applyPadding()
    })
    const secondFrame = window.requestAnimationFrame(() => {
      window.cancelAnimationFrame(firstFrame)
      applyPadding()
    })

    window.addEventListener("resize", applyPadding)

    return () => {
      window.cancelAnimationFrame(firstFrame)
      window.cancelAnimationFrame(secondFrame)
      window.removeEventListener("resize", applyPadding)
      document.body.style.paddingBottom = ""
    }
  }, [isVisible, showPreferences])

  const decide = (choice: { analytics: boolean; marketing: boolean }) => {
    saveCookieConsent(choice)
    setAnalytics(choice.analytics)
    setMarketing(choice.marketing)
    setIsDismissed(true)
    setIsReopened(false)
    setShowPreferences(false)
  }

  if (!isVisible) {
    return null
  }

  return (
    <div
      ref={bannerRef}
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-ui-border-base bg-white shadow-lg"
    >
      <div className="content-container flex flex-col gap-y-4 py-4 small:max-h-none max-h-[80vh] overflow-y-auto">
        <div className="flex flex-col gap-y-2 small:flex-row small:items-start small:justify-between small:gap-x-8">
          <div className="flex flex-col gap-y-1">
            <Text className="txt-medium-plus text-ui-fg-base">Cookies</Text>
            <Text className="txt-small text-ui-fg-subtle">
              We use cookies that are necessary for the store to work, such as
              keeping your cart and your sign-in session. Analytics and
              marketing cookies are only set with your permission. Read more in
              our{" "}
              <LocalizedClientLink
                href="/privacy"
                className="underline hover:text-ui-fg-base"
              >
                privacy policy
              </LocalizedClientLink>
              .
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2 small:justify-end">
            <Button
              variant="secondary"
              size="small"
              onClick={() => setShowPreferences((value) => !value)}
            >
              Manage preferences
            </Button>
            <Button
              variant="secondary"
              size="small"
              onClick={() => decide({ analytics: false, marketing: false })}
            >
              Reject non-essential
            </Button>
            <Button
              variant="primary"
              size="small"
              onClick={() => decide({ analytics: true, marketing: true })}
            >
              Accept all
            </Button>
          </div>
        </div>

        {showPreferences && (
          <div className="flex flex-col gap-y-3 border-t border-ui-border-base pt-4">
            <div className="grid grid-cols-1 gap-3 small:grid-cols-3">
              <div className="flex flex-col gap-y-1">
                <div className="flex items-center gap-x-2">
                  <Checkbox id="consent-necessary" checked disabled readOnly />
                  <Label htmlFor="consent-necessary">Necessary</Label>
                </div>
                <Text className="txt-small text-ui-fg-subtle">
                  Cart, sign-in session and security. Always on.
                </Text>
              </div>

              <div className="flex flex-col gap-y-1">
                <div className="flex items-center gap-x-2">
                  <Checkbox
                    id="consent-analytics"
                    checked={analytics}
                    onChange={(event) => setAnalytics(event.target.checked)}
                  />
                  <Label htmlFor="consent-analytics">Analytics</Label>
                </div>
                <Text className="txt-small text-ui-fg-subtle">
                  Helps us see which pages are used and fix errors.
                </Text>
              </div>

              <div className="flex flex-col gap-y-1">
                <div className="flex items-center gap-x-2">
                  <Checkbox
                    id="consent-marketing"
                    checked={marketing}
                    onChange={(event) => setMarketing(event.target.checked)}
                  />
                  <Label htmlFor="consent-marketing">Marketing</Label>
                </div>
                <Text className="txt-small text-ui-fg-subtle">
                  Used to show relevant offers on other sites.
                </Text>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                variant="primary"
                size="small"
                onClick={() => decide({ analytics, marketing })}
              >
                Save preferences
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
