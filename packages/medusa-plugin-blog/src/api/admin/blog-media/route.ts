import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import BlogModuleService from "../../../modules/blog/service"
import { BLOG_MODULE } from "../../../modules/blog"
import { parseBody } from "../../utils"
import { registerMediaSchema } from "../validators"
import { createBlogMediaWorkflow } from "../../../workflows/create-blog-media"
import { imagePath } from "../../../lib/image-url"

const IMAGE_URL = /\.(avif|gif|jpe?g|png|svg|webp)(\?.*)?$/i

type MediaRecord = {
  id: string
  file_id: string
  url: string
  filename: string
}

type PostRecord = {
  id: string
  title: string
  cover_image?: string | null
}

const toMediaFile = (media: MediaRecord) => ({
  id: media.id,
  file_id: media.file_id,
  url: media.url,
  filename: media.filename,
})

// The same file can be stored with a different host (localhost vs 127.0.0.1),
// so match covers and media by path.
export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const service = req.scope.resolve<BlogModuleService>(BLOG_MODULE)

  const [files, posts] = await Promise.all([
    service.listBlogMedias({}, { take: 200, order: { created_at: "DESC" } }),
    service.listBlogPosts({}, { take: 1000 }) as Promise<PostRecord[]>,
  ])

  // Posts still using an image as their cover, so the picker can warn before
  // deleting a file that would leave them with a broken image.
  const usage = new Map<string, { id: string; title: string }[]>()
  for (const post of posts) {
    if (!post.cover_image) {
      continue
    }

    const key = imagePath(post.cover_image)
    usage.set(key, [...(usage.get(key) ?? []), { id: post.id, title: post.title }])
  }

  res.json({
    files: files
      .filter((file) => IMAGE_URL.test(file.url))
      .map((file) => ({
        ...toMediaFile(file),
        posts: usage.get(imagePath(file.url)) ?? [],
      })),
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const body = parseBody(registerMediaSchema, req.body)
  const service = req.scope.resolve<BlogModuleService>(BLOG_MODULE)
  const fileIds = body.files.map((file) => file.file_id)

  const existing = await service.listBlogMedias({ file_id: fileIds })
  const known = new Set(existing.map((file) => file.file_id))
  const missing = body.files.filter((file) => !known.has(file.file_id))

  const { result: created } = missing.length
    ? await createBlogMediaWorkflow(req.scope).run({ input: { files: missing } })
    : { result: [] }

  res.status(200).json({
    files: created.map(toMediaFile),
  })
}
