import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { CMS_MODULE } from "../../../../modules/cms"
import CmsModuleService from "../../../../modules/cms/service"
import { CACHE_TAGS } from "../../../../lib/cache-tags"
import { revalidateStorefront } from "../../../../lib/revalidate-storefront"
import type { SiteLink, UpdateSiteLayoutInput } from "../../../../types/cms"
import { updateSiteLayoutWorkflow } from "../../../../workflows/update-site-layout"
import { parseBody } from "../../../utils"
import { siteLayoutSchema } from "../validators"

const collectCmsLinks = (input: UpdateSiteLayoutInput): SiteLink[] => [
  ...input.nav_links.filter((link) => link.type === "cms"),
  ...input.footer_columns.flatMap((column) =>
    column.links.filter((link) => link.type === "cms")
  ),
]

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const service = req.scope.resolve<CmsModuleService>(CMS_MODULE)
  const layout = await service.getSiteLayout()

  res.json({ layout })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(siteLayoutSchema, req.body) as UpdateSiteLayoutInput
  const service = req.scope.resolve<CmsModuleService>(CMS_MODULE)

  const slugs = Array.from(
    new Set(collectCmsLinks(body).map((link) => link.value))
  )

  if (slugs.length) {
    const pages = await service.listCmsPages(
      { slug: slugs },
      { select: ["id", "slug"] }
    )
    const known = new Set(pages.map((page) => page.slug))
    const missing = slugs.filter((slug) => !known.has(slug))

    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Unknown CMS page slug(s): ${missing.join(", ")}`
      )
    }
  }

  const input: UpdateSiteLayoutInput = {
    brand_name: body.brand_name,
    logo_url: body.logo_url || null,
    vat_number: body.vat_number || null,
    company_address: body.company_address || null,
    announcement: body.announcement || null,
    nav_links: body.nav_links,
    footer_columns: body.footer_columns,
    social_links: body.social_links,
    copyright: body.copyright || null,
  }

  const { result } = await updateSiteLayoutWorkflow(req.scope).run({ input })

  // The storefront still revalidates on its own; this only makes the change
  // visible immediately when the revalidation endpoint is configured.
  void revalidateStorefront([CACHE_TAGS.layout])

  res.status(200).json({ layout: result })
}
