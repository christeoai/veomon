import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import BlogModuleService from "../../modules/blog/service"
import { BLOG_MODULE } from "../../modules/blog"
import { imagePath } from "../../lib/image-url"

export type CreateBlogMediaInput = {
  files: {
    file_id: string
    url: string
    filename: string
  }[]
}

export const createBlogMediaStep = createStep(
  "create-blog-media",
  async (input: CreateBlogMediaInput, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const media = await service.createBlogMedias(input.files)

    return new StepResponse(
      media,
      media.map((file) => file.id)
    )
  },
  async (ids, { container }) => {
    if (!ids?.length) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    await service.deleteBlogMedias(ids)
  }
)

type FileService = {
  deleteFiles: (ids: string[]) => Promise<void>
}

export const deleteBlogMediaStep = createStep(
  "delete-blog-media",
  async (input: { id: string }, { container }) => {
    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    const media = await service.retrieveBlogMedia(input.id)

    if (!media) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Blog media with id ${input.id} was not found`
      )
    }

    // Deleting a cover would leave published posts with a broken image, and
    // clearing their covers behind the editor's back is worse, so keep the file
    // until those posts point somewhere else.
    const posts = (await service.listBlogPosts({}, { take: 1000 })) as {
      title: string
      cover_image?: string | null
    }[]
    const path = imagePath(media.url)
    const covers = posts
      .filter((post) => post.cover_image && imagePath(post.cover_image) === path)
      .map((post) => `"${post.title}"`)

    if (covers.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `This image is still the cover of ${covers.join(", ")}. Change ${
          covers.length === 1 ? "that cover" : "those covers"
        } before deleting it.`
      )
    }

    await service.deleteBlogMedias([input.id])

    // The record is what the picker lists, but the stored file stays publicly
    // reachable from /static, so drop it as well.
    const fileService = container.resolve<FileService>(Modules.FILE)
    await fileService.deleteFiles([media.file_id])

    return new StepResponse({ id: input.id }, media)
  },
  async (media, { container }) => {
    if (!media) {
      return
    }

    const service = container.resolve<BlogModuleService>(BLOG_MODULE)
    await service.createBlogMedias(media as never)
  }
)
