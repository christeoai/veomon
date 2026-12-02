import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import CmsModuleService from "../../modules/cms/service"
import { CMS_MODULE } from "../../modules/cms"
import type { UpdateSiteLayoutInput } from "../../types/cms"

type StoredLayout = Awaited<ReturnType<CmsModuleService["getSiteLayout"]>>

type CompensationInput = {
  previous: StoredLayout
  createdId: string | null
}

export const updateSiteLayoutStep = createStep(
  "update-site-layout",
  async (input: UpdateSiteLayoutInput, { container }) => {
    const service = container.resolve<CmsModuleService>(CMS_MODULE)
    const previous = await service.getSiteLayout()

    const layout = previous
      ? await service.updateCmsSiteLayouts({
          id: previous.id,
          ...input,
        } as never)
      : await service.createCmsSiteLayouts({ ...input } as never)

    return new StepResponse(layout, {
      previous,
      createdId: previous ? null : layout.id,
    } as CompensationInput)
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return
    }

    const service = container.resolve<CmsModuleService>(CMS_MODULE)
    const { previous, createdId } = compensation

    if (!previous && createdId) {
      await service.deleteCmsSiteLayouts([createdId])
      return
    }

    if (!previous) {
      return
    }

    await service.updateCmsSiteLayouts({
      id: previous.id,
      brand_name: previous.brand_name,
      logo_url: previous.logo_url,
      vat_number: previous.vat_number,
      company_address: previous.company_address,
      announcement: previous.announcement,
      nav_links: previous.nav_links,
      footer_columns: previous.footer_columns,
      social_links: previous.social_links,
      copyright: previous.copyright,
    } as never)
  }
)
