import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "gb"
const CART_COOKIE = "_medusa_cart_id"
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

async function getRegionMap(cacheId: string): Promise<Map<string, HttpTypes.StoreRegion>> {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (!BACKEND_URL) {
    throw new Error(
      "Middleware.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a NEXT_PUBLIC_MEDUSA_BACKEND_URL environment variable."
    )
  }

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    // Fetch regions from Medusa. We can't use the JS client here because middleware is running on Edge and the client needs a Node environment.
    const response = await fetch(`${BACKEND_URL}/store/regions`, {
      method: "GET",
      headers: {
        "x-publishable-api-key": PUBLISHABLE_API_KEY!,
      },
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
      cache: "force-cache",
    })

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`)
    }

    const json = await response.json()

    const { regions } = json

    if (!regions?.length) {
      return new Map<string, HttpTypes.StoreRegion>()
    }

    // Create a map of country codes to regions.
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2 ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

/**
 * Resolves the country code from the URL, falling back to the store default.
 * Not IP-based, so crawlers and AI agents get a stable redirect.
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  let countryCode

  const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

  if (urlCountryCode && regionMap.has(urlCountryCode)) {
    countryCode = urlCountryCode
  } else if (regionMap.has(DEFAULT_REGION)) {
    countryCode = DEFAULT_REGION
  } else if (regionMap.keys().next().value) {
    countryCode = regionMap.keys().next().value
  }

  return countryCode
}

/**
 * Replaces a cart id cookie that points at a deleted or completed cart with a
 * fresh cart in the visitor's region. A stale cookie otherwise makes checkout
 * render a 404 page.
 */
async function repairStaleCart(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion>,
  countryCode: string | undefined
): Promise<string | null> {
  const cartId = request.cookies.get(CART_COOKIE)?.value

  if (!cartId) {
    return null
  }

  const headers = {
    "x-publishable-api-key": PUBLISHABLE_API_KEY!,
  }

  try {
    const response = await fetch(
      `${BACKEND_URL}/store/carts/${encodeURIComponent(cartId)}?fields=id`,
      { headers, cache: "no-store" }
    )

    // Only a missing cart means the cookie is stale. Other failures (backend
    // down, rate limit) keep the existing cookie and cart.
    if (response.status !== 404 && response.status !== 400) {
      return null
    }
  } catch {
    return null
  }

  const region =
    (countryCode ? regionMap.get(countryCode) : undefined) ??
    regionMap.get(DEFAULT_REGION)

  if (!region) {
    return null
  }

  try {
    const response = await fetch(`${BACKEND_URL}/store/carts`, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ region_id: region.id }),
      cache: "no-store",
    })

    if (!response.ok) {
      return null
    }

    const { cart } = (await response.json()) as { cart?: { id?: string } }
    return cart?.id ?? null
  } catch {
    return null
  }
}

/**
 * Middleware to handle region selection and onboarding status.
 */
export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  const regionMap = await getRegionMap(cacheId)
  const countryCode = await getCountryCode(request, regionMap)

  // Cart pages cannot write cookies while rendering, so a stale cart cookie is
  // repaired here before the page loads.
  const replacementCartId =
    request.method === "GET"
      ? await repairStaleCart(request, regionMap, countryCode)
      : null

  const withCartCookie = (response: NextResponse) => {
    if (replacementCartId) {
      response.cookies.set(CART_COOKIE, replacementCartId, {
        maxAge: CART_COOKIE_MAX_AGE,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      })
    }
    return response
  }

  // if the country code is available, use it, otherwise use the default region
  const country = countryCode || DEFAULT_REGION
  const firstPathSegment = request.nextUrl.pathname.split("/")[1]?.toLowerCase()
  const urlHasCountry = firstPathSegment === country.toLowerCase()

  // Serve the default region at "/" instead of redirecting, so agents and
  // crawlers get the storefront content directly from the root URL.
  if (urlHasCountry || request.nextUrl.pathname === "/") {
    const response = urlHasCountry
      ? NextResponse.next()
      : NextResponse.rewrite(new URL(`/${country}`, request.url))
    if (!cacheIdCookie) {
      response.cookies.set("_medusa_cache_id", cacheId, {
        maxAge: 60 * 60 * 24,
      })
    }
    return withCartCookie(response)
  }

  // if the url doesn't have the country, redirect to it
  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname
  const queryString = request.nextUrl.search || ""
  const redirectUrl = `${request.nextUrl.origin}/${country}${redirectPath}${queryString}`

  return withCartCookie(NextResponse.redirect(redirectUrl, 307))
}

export const config = {
  matcher: [
    "/((?!api|ucp|buy|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
