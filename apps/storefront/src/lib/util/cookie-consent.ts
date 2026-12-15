/**
 * Stores the visitor's cookie choice in localStorage. No cookie is set for the
 * choice itself, and the record carries a timestamp for the consent log.
 *
 * The current value is exposed through a small external store, so the banner
 * can read it with useSyncExternalStore instead of setting state in an effect.
 */

export type CookieConsent = {
  version: 1
  necessary: true
  analytics: boolean
  marketing: boolean
  decidedAt: string
}

export type CookieChoice = {
  analytics: boolean
  marketing: boolean
}

export const COOKIE_CONSENT_STORAGE_KEY = "cookie_consent_v1"

/** Marks the server render and the hydration pass, before storage is read. */
export const COOKIE_CONSENT_SERVER_SNAPSHOT = "server"

const listeners = new Set<() => void>()

/** Listeners that reopen the banner after an earlier choice. */
const reopenListeners = new Set<() => void>()

const notify = () => {
  listeners.forEach((listener) => listener())
}

export const getCookieConsentSnapshot = (): string | null => {
  try {
    return window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY)
  } catch {
    return null
  }
}

export const subscribeToCookieConsent = (listener: () => void) => {
  listeners.add(listener)

  const onStorage = (event: StorageEvent) => {
    if (event.key === COOKIE_CONSENT_STORAGE_KEY) {
      notify()
    }
  }

  window.addEventListener("storage", onStorage)

  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export const parseCookieConsent = (raw: string | null): CookieConsent | null => {
  if (!raw) {
    return null
  }

  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsent>

    if (
      parsed?.version !== 1 ||
      typeof parsed.analytics !== "boolean" ||
      typeof parsed.marketing !== "boolean"
    ) {
      return null
    }

    return parsed as CookieConsent
  } catch {
    return null
  }
}

/**
 * Reopens the banner, so a visitor can review or change an earlier choice.
 * The footer link and the banner live in different trees, so they talk
 * through this small store instead of props.
 */
export const openCookieConsentPreferences = () => {
  reopenListeners.forEach((listener) => listener())
}

export const subscribeToCookieConsentReopen = (listener: () => void) => {
  reopenListeners.add(listener)

  return () => {
    reopenListeners.delete(listener)
  }
}

export const saveCookieConsent = (choice: CookieChoice): CookieConsent => {
  const consent: CookieConsent = {
    version: 1,
    necessary: true,
    analytics: choice.analytics,
    marketing: choice.marketing,
    decidedAt: new Date().toISOString(),
  }

  try {
    window.localStorage.setItem(
      COOKIE_CONSENT_STORAGE_KEY,
      JSON.stringify(consent)
    )
    notify()
  } catch {
    // Storage can be blocked (private mode, full quota). The banner still
    // closes for this page view, so the visitor is not trapped.
  }

  return consent
}
