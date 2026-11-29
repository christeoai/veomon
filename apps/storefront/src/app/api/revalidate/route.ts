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
  const tags = body?.tags

  if (
    !Array.isArray(tags) ||
    !tags.every((tag: unknown) => typeof tag === "string")
  ) {
    return NextResponse.json(
      { message: "Expected { tags: string[] }" },
      { status: 400 }
    )
  }

  const purgeTags = tags as string[]

  // Unknown tags are rejected instead of dropped: a typo or a renamed tag on
  // the writer side has to fail loudly, or the purge never happens and nothing
  // anywhere reports it.
  const unknownTags = purgeTags.filter((tag) => !ALLOWED_TAGS.has(tag))

  if (unknownTags.length) {
    return NextResponse.json(
      { message: `Unknown cache tag: ${unknownTags.join(", ")}` },
      { status: 400 }
    )
  }

  purgeTags.forEach((tag) => revalidateTag(tag, { expire: 0 }))

  return NextResponse.json({ revalidated: purgeTags })
}
