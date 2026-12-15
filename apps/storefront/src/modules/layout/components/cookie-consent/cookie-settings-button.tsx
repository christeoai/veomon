"use client"

import { openCookieConsentPreferences } from "@lib/util/cookie-consent"

/**
 * Footer entry point. It reopens the banner, so a visitor who already chose
 * can change the analytics and marketing preferences later.
 */
export default function CookieSettingsButton() {
  return (
    <button
      type="button"
      className="txt-compact-small text-ui-fg-muted hover:text-ui-fg-base underline"
      onClick={openCookieConsentPreferences}
    >
      Cookie settings
    </button>
  )
}
