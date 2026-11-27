import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import BlogModuleService from "../../modules/blog/service"
import { BLOG_MODULE } from "../../modules/blog"
import type {
  CreateBlogCategoryInput,
  UpdateBlogCategoryInput,
} from "../../types/blog"

export const createCategoryStep = createStep(
  "create-category",
  async (input: CreateBlogCategoryInput, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const category = await service.createBlogCategories({
      ...input,
      rank: input.rank ?? 0,
    } as never)

    return new StepResponse(category, category.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    await service.deleteBlogCategories([id])
  }
)

export const updateCategoryStep = createStep(
  "update-category",
  async (input: UpdateBlogCategoryInput, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const previous = await service.retrieveBlogCategory(input.id)

    if (!previous) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Blog category with id ${input.id} was not found`
      )
    }

    const category = await service.updateBlogCategories(input as never)
    return new StepResponse(category, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    await service.updateBlogCategories({
      id: previous.id,
      name: previous.name,
      handle: previous.handle,
      description: previous.description,
      rank: previous.rank,
    } as never)
  }
)

export const deleteCategoryStep = createStep(
  "delete-category",
  async (input: { id: string }, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const previous = await service.retrieveBlogCategory(input.id)

    if (!previous) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Blog category with id ${input.id} was not found`
      )
    }

    const posts = await service.listBlogPosts({ category_id: input.id })
    if (posts.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Move or delete the posts in this category before deleting it"
      )
    }

    await service.deleteBlogCategories([input.id])
    return new StepResponse({ id: input.id })
  }
)
