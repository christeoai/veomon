import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import BlogModuleService from "../../modules/blog/service"
import { BLOG_MODULE } from "../../modules/blog"
import type { CreateBlogPostInput } from "../../types/blog"
import { PostStatus } from "../../types/blog"

export const createPostStep = createStep(
  "create-post",
  async (input: CreateBlogPostInput, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const {
      product_ids: _productIds,
      related_post_ids,
      ...data
    } = input

    const post = await service.createBlogPosts({
      ...data,
      related_posts: { ids: related_post_ids ?? [] },
      status: data.status ?? PostStatus.DRAFT,
      published_at: data.published_at
        ? new Date(data.published_at)
        : data.status === PostStatus.PUBLISHED
        ? new Date()
        : null,
    } as never)

    return new StepResponse(post, post.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    await service.deleteBlogPosts([id])
  }
)

export const updatePostStep = createStep(
  "update-post",
  async (
    input: Partial<CreateBlogPostInput> & { id: string },
    { container }
  ) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)

    const previous = await service.retrieveBlogPost(input.id)
    if (!previous) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Blog post with id ${input.id} was not found`
      )
    }

    const {
      product_ids: _productIds,
      related_post_ids,
      ...data
    } = input
    const update: Record<string, unknown> = { ...data }

    if (related_post_ids !== undefined) {
      update.related_posts = { ids: related_post_ids }
    }

    if (data.published_at !== undefined) {
      update.published_at = data.published_at
        ? new Date(data.published_at)
        : null
    } else if (
      data.status === PostStatus.PUBLISHED &&
      !previous.published_at
    ) {
      update.published_at = new Date()
    }

    const post = await service.updateBlogPosts(update as never)

    return new StepResponse(post, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    await service.updateBlogPosts({
      id: previous.id,
      title: previous.title,
      slug: previous.slug,
      content: previous.content,
      excerpt: previous.excerpt,
      status: previous.status,
      featured: previous.featured,
      cover_image: previous.cover_image,
      seo_title: previous.seo_title,
      seo_description: previous.seo_description,
      related_posts: previous.related_posts,
      published_at: previous.published_at,
      category_id: (previous as { category_id?: string | null }).category_id,
    } as never)
  }
)

export const deletePostStep = createStep(
  "delete-post",
  async (input: { id: string }, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const previous = await service.retrieveBlogPost(input.id)

    if (!previous) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Blog post with id ${input.id} was not found`
      )
    }

    await service.deleteBlogPosts([input.id])

    return new StepResponse({ id: input.id }, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const { id: _id, created_at, updated_at, deleted_at, ...data } = previous
    await service.createBlogPosts(data as never)
  }
)
