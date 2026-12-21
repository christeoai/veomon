import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import CmsModuleService from "../../modules/cms/service"
import { CMS_MODULE } from "../../modules/cms"
import type { CreateCmsPageInput, UpdateCmsPageInput } from "../../types/cms"
import { PageStatus } from "../../types/cms"

const EMPTY_CONTENT = { content: [], root: {} }

export const createPageStep = createStep(
  "create-page",
  async (input: CreateCmsPageInput, { container }) => {
    const service = container.resolve<CmsModuleService>(CMS_MODULE)

    const page = await service.createCmsPages({
      ...input,
      content_json: input.content_json ?? EMPTY_CONTENT,
      status: input.status ?? PageStatus.DRAFT,
      published_at: input.published_at
        ? new Date(input.published_at)
        : input.status === PageStatus.PUBLISHED
        ? new Date()
        : null,
    } as never)

    return new StepResponse(page, page.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }

    const service = container.resolve<CmsModuleService>(CMS_MODULE)
    await service.deleteCmsPages([id])
  }
)

export const updatePageStep = createStep(
  "update-page",
  async (input: UpdateCmsPageInput, { container }) => {
    const service = container.resolve<CmsModuleService>(CMS_MODULE)

    const previous = await service.retrieveCmsPage(input.id)
    if (!previous) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `CMS page with id ${input.id} was not found`
      )
    }

    const update: Record<string, unknown> = { ...input }

    if (input.published_at !== undefined) {
      update.published_at = input.published_at
        ? new Date(input.published_at)
        : null
    } else if (
      input.status === PageStatus.PUBLISHED &&
      !previous.published_at
    ) {
      update.published_at = new Date()
    } else if (input.status === PageStatus.DRAFT && previous.published_at) {
      update.published_at = null
    }

    const page = await service.updateCmsPages(update as never)

    return new StepResponse(page, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }

    const service = container.resolve<CmsModuleService>(CMS_MODULE)
    await service.updateCmsPages({
      id: previous.id,
      title: previous.title,
      slug: previous.slug,
      content_json: previous.content_json,
      status: previous.status,
      seo_title: previous.seo_title,
      seo_description: previous.seo_description,
      seo_image: previous.seo_image,
      noindex: previous.noindex,
      published_at: previous.published_at,
    } as never)
  }
)

export const deletePageStep = createStep(
  "delete-page",
  async (input: { id: string }, { container }) => {
    const service = container.resolve<CmsModuleService>(CMS_MODULE)
    const previous = await service.retrieveCmsPage(input.id)

    if (!previous) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `CMS page with id ${input.id} was not found`
      )
    }

    await service.deleteCmsPages([input.id])

    return new StepResponse({ id: input.id }, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }

    const service = container.resolve<CmsModuleService>(CMS_MODULE)
    const { id: _id, created_at, updated_at, deleted_at, ...data } = previous
    await service.createCmsPages(data as never)
  }
)
