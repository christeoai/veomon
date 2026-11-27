import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"
import Image from "next/image"
import type { BlogPostSummary } from "@lib/data/blog"

const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date(value))
    : ""

export default function BlogPostCard({ post }: { post: BlogPostSummary }) {
  return (
    <LocalizedClientLink
      href={`/blog/${post.slug}`}
      className="group flex flex-col gap-y-4"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-large bg-ui-bg-subtle">
        {post.cover_image ? (
          <Image
            src={post.cover_image}
            alt={post.title}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Text className="text-ui-fg-muted">Journal</Text>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-y-2">
        <div className="flex items-center gap-x-3 txt-compact-small text-ui-fg-muted">
          {post.category && <span>{post.category.name}</span>}
          {post.category && post.published_at && <span aria-hidden>·</span>}
          {post.published_at && <span>{formatDate(post.published_at)}</span>}
        </div>
        <Text className="txt-compact-large-plus text-ui-fg-base group-hover:text-ui-fg-interactive">
          {post.title}
        </Text>
        {post.excerpt && (
          <Text className="txt-small text-ui-fg-subtle line-clamp-3">
            {post.excerpt}
          </Text>
        )}
      </div>
    </LocalizedClientLink>
  )
}
