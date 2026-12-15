import {
  Button,
  FocusModal,
  Input,
  Label,
  Select,
  Switch,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { sdk } from "../../../lib/sdk"
import MarkdownEditor from "./markdown-editor"
import MediaPicker from "./media-picker"
import ProductPicker from "./product-picker"
import RelatedPostPicker from "./related-post-picker"
import type { BlogCategory, BlogPost, BlogProductRef } from "../types"

type PostFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  post?: BlogPost | null
  categories: BlogCategory[]
  availablePosts: BlogPost[]
  onSaved: () => void
}

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const PostForm = ({
  open,
  onOpenChange,
  post,
  categories,
  availablePosts,
  onSaved,
}: PostFormProps) => {
  const [title, setTitle] = useState("")
  const [slug, setSlug] = useState("")
  const [excerpt, setExcerpt] = useState("")
  const [content, setContent] = useState("")
  const [status, setStatus] = useState<"draft" | "published">("draft")
  const [featured, setFeatured] = useState(false)
  const [coverImage, setCoverImage] = useState("")
  const [seoTitle, setSeoTitle] = useState("")
  const [seoDescription, setSeoDescription] = useState("")
  const [categoryId, setCategoryId] = useState("none")
  const [products, setProducts] = useState<BlogProductRef[]>([])
  const [relatedPostIds, setRelatedPostIds] = useState<string[]>([])
  const [coverPickerOpen, setCoverPickerOpen] = useState(false)

  useEffect(() => {
    if (!open) {
      return
    }

    setTitle(post?.title ?? "")
    setSlug(post?.slug ?? "")
    setExcerpt(post?.excerpt ?? "")
    setContent(post?.content ?? "")
    setStatus(post?.status ?? "draft")
    setFeatured(Boolean(post?.featured))
    setCoverImage(post?.cover_image ?? "")
    setSeoTitle(post?.seo_title ?? "")
    setSeoDescription(post?.seo_description ?? "")
    setCategoryId(post?.category?.id ?? "none")
    setProducts(post?.products ?? [])
    setRelatedPostIds(post?.related_post_ids ?? [])
  }, [open, post])

  const mutation = useMutation({
    mutationFn: async () => {
      const body = {
        title,
        slug: slug || toSlug(title),
        excerpt: excerpt || null,
        content,
        status,
        featured,
        cover_image: coverImage || null,
        seo_title: seoTitle || null,
        seo_description: seoDescription || null,
        category_id: categoryId === "none" ? null : categoryId,
        product_ids: products.map((product) => product.id),
        related_post_ids: relatedPostIds,
      }

      return sdk.client.fetch<{ post: BlogPost }>(
        post ? `/admin/blog-posts/${post.id}` : "/admin/blog-posts",
        {
          method: "POST",
          body,
        }
      )
    },
    onSuccess: () => {
      toast.success(post ? "Post updated" : "Post created")
      onSaved()
      onOpenChange(false)
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not save the post")
    },
  })

  return (
    <FocusModal open={open} onOpenChange={onOpenChange}>
      <FocusModal.Content>
        <FocusModal.Header>
          <Text weight="plus">{post ? "Edit post" : "New post"}</Text>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-y-6 py-8">
            <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="post-title" size="small" weight="plus">
                  Title
                </Label>
                <Input
                  id="post-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  onBlur={() => {
                    if (!slug) {
                      setSlug(toSlug(title))
                    }
                  }}
                  placeholder="How to style the summer collection"
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="post-slug" size="small" weight="plus">
                  Slug
                </Label>
                <Input
                  id="post-slug"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder="how-to-style-the-summer-collection"
                />
              </div>
            </div>

            <div className="flex flex-col gap-y-2">
              <Label htmlFor="post-excerpt" size="small" weight="plus">
                Excerpt
              </Label>
              <Textarea
                id="post-excerpt"
                value={excerpt}
                onChange={(event) => setExcerpt(event.target.value)}
                rows={2}
                placeholder="Short summary shown on the blog index and in search results"
              />
            </div>

            <div className="flex flex-col gap-y-2">
              <Label htmlFor="post-content" size="small" weight="plus">
                Content (Markdown)
              </Label>
              <MarkdownEditor id="post-content" value={content} onChange={setContent} />
            </div>

            <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Category
                </Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <Select.Trigger>
                    <Select.Value placeholder="No category" />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="none">No category</Select.Item>
                    {categories.map((category) => (
                      <Select.Item key={category.id} value={category.id}>
                        {category.name}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Status
                </Label>
                <Select
                  value={status}
                  onValueChange={(value) =>
                    setStatus(value as "draft" | "published")
                  }
                >
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="draft">Draft</Select.Item>
                    <Select.Item value="published">Published</Select.Item>
                  </Select.Content>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-ui-border-base px-4 py-3">
              <div className="flex flex-col gap-y-1">
                <Text size="small" leading="compact" weight="plus">
                  Featured
                </Text>
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  Highlight this post on the blog index.
                </Text>
              </div>
              <Switch checked={featured} onCheckedChange={setFeatured} />
            </div>

            <div className="flex flex-col gap-y-2">
              <Label size="small" weight="plus">
                Cover image
              </Label>
              <div className="flex items-center gap-x-4 rounded-lg border border-ui-border-base p-3">
                <div className="h-20 w-32 shrink-0 overflow-hidden rounded-md bg-ui-bg-subtle">
                  {coverImage && (
                    <img
                      src={coverImage}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-y-2">
                  <div className="flex items-center gap-x-2">
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => setCoverPickerOpen(true)}
                    >
                      {coverImage ? "Change image" : "Choose image"}
                    </Button>
                    {coverImage && (
                      <Button
                        type="button"
                        size="small"
                        variant="transparent"
                        onClick={() => setCoverImage("")}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <Text
                    size="small"
                    leading="compact"
                    className="truncate text-ui-fg-subtle"
                  >
                    {coverImage ||
                      "Pick an image from the file storage."}
                  </Text>
                </div>
              </div>
              <MediaPicker
                open={coverPickerOpen}
                onOpenChange={setCoverPickerOpen}
                onSelect={(file) => {
                  setCoverImage(file.url)
                  setCoverPickerOpen(false)
                }}
              />
            </div>

            <div className="flex flex-col gap-y-4 rounded-lg border border-ui-border-base p-4">
              <Text size="small" leading="compact" weight="plus">
                SEO
              </Text>
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="post-seo-title" size="small">
                  SEO title
                </Label>
                <Input
                  id="post-seo-title"
                  value={seoTitle}
                  onChange={(event) => setSeoTitle(event.target.value)}
                  placeholder={title || "Defaults to the post title"}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="post-seo-description" size="small">
                  SEO description
                </Label>
                <Textarea
                  id="post-seo-description"
                  value={seoDescription}
                  onChange={(event) => setSeoDescription(event.target.value)}
                  rows={2}
                  placeholder={excerpt || "Defaults to the excerpt"}
                />
              </div>
            </div>

            <ProductPicker selected={products} onChange={setProducts} />
            <RelatedPostPicker
              availablePosts={availablePosts}
              currentPostId={post?.id}
              selectedIds={relatedPostIds}
              onChange={setRelatedPostIds}
            />
          </div>
        </FocusModal.Body>
        <FocusModal.Footer>
          <div className="flex items-center justify-end gap-x-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              isLoading={mutation.isPending}
              disabled={!title.trim() || !content.trim()}
              onClick={() => mutation.mutate()}
            >
              {post ? "Save changes" : "Create post"}
            </Button>
          </div>
        </FocusModal.Footer>
      </FocusModal.Content>
    </FocusModal>
  )
}

export default PostForm
