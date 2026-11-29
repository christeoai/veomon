import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { CMS_MODULE } from "../../../../modules/cms"
import CmsModuleService from "../../../../modules/cms/service"

/**
 * Returns `null` until the layout is saved once, which tells the storefront to
 * keep rendering its built-in header and footer.
 */
export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const service = req.scope.resolve<CmsModuleService>(CMS_MODULE)
  const layout = await service.getSiteLayout()

  res.json({ layout })
}
