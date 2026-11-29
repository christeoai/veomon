import {
  CATEGORIES_CACHE_TAG,
  CMS_LAYOUT_CACHE_TAG,
  CMS_PAGES_CACHE_TAG,
  COLLECTIONS_CACHE_TAG,
  PRODUCTS_CACHE_TAG,
} from "@lib/data/cache"
import { revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

// Only CMS-owned and catalogue tags may be purged from outside the storefront.
// Per-visitor tags (carts, customers, fulfillment) stay out of this list.
const ALLOWED_TAGS = new Set([
  CMS_LAYOUT_CACHE_TAG,
  CMS_PAGES_CACHE_TAG,
  PRODUCTS_CACHE_TAG,
  CATEGORIES_CACHE_TAG,
  COLLECTIONS_CACHE_TAG,
])

export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET

  if (!secret || request.headers.get("x-revalidate-secret") !== secret) {
    return NextResponse.json(
      { message: "Invalid revalidation secret" },
      { status: 401 }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    tags?: unknown
  } | null

  const tags = Array.isArray(body?.tags)
    ? body.tags.filter(
        (tag): tag is string =>
          typeof tag === "string" && ALLOWED_TAGS.has(tag)
      )
    : []

  tags.forEach((tag) => revalidateTag(tag, { expire: 0 }))

  return NextResponse.json({ revalidated: tags })
}
