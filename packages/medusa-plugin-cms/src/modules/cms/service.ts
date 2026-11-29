import { MedusaService } from "@medusajs/framework/utils"
import Page from "./models/page"
import SiteLayout from "./models/site-layout"

class CmsModuleService extends MedusaService({
  CmsPage: Page,
  CmsSiteLayout: SiteLayout,
}) {
  /**
   * The settings are a singleton, so callers never need an id: the oldest row
   * wins and an empty table means "use the storefront defaults".
   */
  async getSiteLayout() {
    const [layout] = await this.listCmsSiteLayouts(
      {},
      { take: 1, order: { created_at: "ASC" } }
    )

    return layout ?? null
  }
}

export default CmsModuleService
