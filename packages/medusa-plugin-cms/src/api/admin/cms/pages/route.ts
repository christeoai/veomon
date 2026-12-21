import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import CmsModuleService from "../../../../modules/cms/service"
import { CMS_MODULE } from "../../../../modules/cms"
import { CACHE_TAGS } from "../../../../lib/cache-tags"
import { revalidateStorefront } from "../../../../lib/revalidate-storefront"
import { slugify } from "../../../../lib/slugify"
import type { PageStatus } from "../../../../types/cms"
import { createPageWorkflow } from "../../../../workflows/create-page"
import { parseBody, parsePagination } from "../../../utils"
import { createPageSchema } from "../validators"

const PAGE_FIELDS = [
  "id",
  "title",
  "slug",
  "content_json",
  "status",
  "seo_title",
  "seo_description",
  "seo_image",
  "noindex",
  "published_at",
  "created_at",
  "updated_at",
]

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { take, skip } = parsePagination(req.query as Record<string, unknown>)

  const filters: Record<string, unknown> = {}
  if (req.query.status) {
    filters.status = req.query.status
  }

  const { data, metadata } = await query.graph({
    entity: "cms_page",
    fields: PAGE_FIELDS,
    filters,
    pagination: {
      skip,
      take,
      order: { created_at: "DESC" },
    },
  })

  res.json({
    pages: data,
    count: metadata?.count ?? data.length,
    offset: skip,
    limit: take,
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(createPageSchema, req.body)
  const service = req.scope.resolve<CmsModuleService>(CMS_MODULE)
  const slug = slugify(body.slug || body.title)

  if (!slug) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A slug could not be generated from the title"
    )
  }

  const existing = await service.listCmsPages({ slug })
  if (existing.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `A page with the slug "${slug}" already exists`
    )
  }

  const { result } = await createPageWorkflow(req.scope).run({
    input: {
      ...body,
      slug,
      status: body.status as PageStatus | undefined,
      published_at: body.published_at
        ? new Date(body.published_at)
        : undefined,
    },
  })

  // A new page can appear in the homepage takeover or the page list before the
  // 60s window is up.
  void revalidateStorefront([CACHE_TAGS.pages])

  res.status(200).json({ page: result })
}
