import { MedusaService } from "@medusajs/framework/utils"
import Page from "./models/page"

class CmsModuleService extends MedusaService({
  CmsPage: Page,
}) {}

export default CmsModuleService
