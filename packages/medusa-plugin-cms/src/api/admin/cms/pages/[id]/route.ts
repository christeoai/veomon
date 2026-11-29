import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import CmsModuleService from "../../../../../modules/cms/service"
import { CMS_MODULE } from "../../../../../modules/cms"
import { CACHE_TAGS } from "../../../../../lib/cache-tags"
import { revalidateStorefront } from "../../../../../lib/revalidate-storefront"
import { slugify } from "../../../../../lib/slugify"
import type { PageStatus } from "../../../../../types/cms"
import { deletePageWorkflow } from "../../../../../workflows/delete-page"
import { updatePageWorkflow } from "../../../../../workflows/update-page"
import { parseBody } from "../../../../utils"
import { updatePageSchema } from "../../validators"

const PAGE_FIELDS = ["*"]

const retrievePage = async (req: MedusaRequest, id: string) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cms_page",
    fields: PAGE_FIELDS,
    filters: { id },
  })

  const page = data[0]
  if (!page) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `CMS page with id ${id} was not found`
    )
  }

  return page
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const page = await retrievePage(req, req.params.id)
  res.json({ page })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(updatePageSchema, req.body)
  const id = req.params.id
  const service = req.scope.resolve<CmsModuleService>(CMS_MODULE)

  await retrievePage(req, id)

  const slug = body.slug ? slugify(body.slug) : undefined
  if (body.slug !== undefined && !slug) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A slug could not be generated"
    )
  }

  if (slug) {
    const existing = await service.listCmsPages({ slug })
    if (existing.some((page) => page.id !== id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `A page with the slug "${slug}" already exists`
      )
    }
  }

  const { result } = await updatePageWorkflow(req.scope).run({
    input: {
      ...body,
      id,
      status: body.status as PageStatus | undefined,
      ...(slug ? { slug } : {}),
      published_at: body.published_at
        ? new Date(body.published_at)
        : body.published_at,
    },
  })

  // Publishing, unpublishing or editing a page must reach the homepage
  // takeover and the page list before their 60s window is up.
  void revalidateStorefront([CACHE_TAGS.pages])

  res.json({ page: result })
}

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const id = req.params.id
  await retrievePage(req, id)

  const { result } = await deletePageWorkflow(req.scope).run({
    input: { id },
  })

  void revalidateStorefront([CACHE_TAGS.pages])

  res.json({ id: result.id, object: "cms_page", deleted: true })
}
