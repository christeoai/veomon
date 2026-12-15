import { MagnifyingGlass, XMark } from "@medusajs/icons"
import { Button, Input, Text } from "@medusajs/ui"
import { useState } from "react"
import type { BlogPost } from "../types"

type RelatedPostPickerProps = {
  availablePosts: BlogPost[]
  currentPostId?: string
  selectedIds: string[]
  onChange: (ids: string[]) => void
}

const RelatedPostPicker = ({
  availablePosts,
  currentPostId,
  selectedIds,
  onChange,
}: RelatedPostPickerProps) => {
  const [term, setTerm] = useState("")
  const normalizedTerm = term.trim().toLowerCase()

  const selectedPosts = selectedIds.map((id) => ({
    id,
    post: availablePosts.find((post) => post.id === id),
  }))
  const results = availablePosts.filter(
    (post) =>
      post.status === "published" &&
      post.id !== currentPostId &&
      !selectedIds.includes(post.id) &&
      normalizedTerm.length > 0 &&
      `${post.title} ${post.slug}`.toLowerCase().includes(normalizedTerm)
  )

  return (
    <div className="flex flex-col gap-y-3">
      <div className="flex flex-col gap-y-1">
        <Text size="small" leading="compact" weight="plus">
          Related stories
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Choose published articles to recommend after this story.
        </Text>
      </div>

      <div className="relative">
        <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-ui-fg-muted" />
        <Input
          aria-label="Search published stories"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search stories by title..."
          className="pl-9"
        />
      </div>

      {normalizedTerm && (
        <div className="max-h-56 overflow-y-auto divide-y divide-ui-border-base rounded-lg border border-ui-border-base">
          {results.length === 0 ? (
            <div className="px-3 py-2">
              <Text size="small" className="text-ui-fg-subtle">
                No published stories found.
              </Text>
            </div>
          ) : (
            results.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onChange([...selectedIds, post.id])}
                className="flex w-full flex-col px-3 py-2 text-left hover:bg-ui-bg-base-hover"
              >
                <Text size="small" leading="compact" weight="plus">
                  {post.title}
                </Text>
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  /{post.slug}
                </Text>
              </button>
            ))
          )}
        </div>
      )}

      {selectedPosts.length > 0 && (
        <ul className="flex flex-col gap-y-2">
          {selectedPosts.map(({ id, post }) => (
            <li
              key={id}
              className="flex items-center justify-between gap-x-3 rounded-lg border border-ui-border-base px-3 py-2"
            >
              <Text size="small" leading="compact" className="min-w-0 truncate">
                {post?.title ?? id}
              </Text>
              <Button
                type="button"
                size="small"
                variant="transparent"
                aria-label={`Remove related story ${post?.title ?? id}`}
                onClick={() => onChange(selectedIds.filter((item) => item !== id))}
              >
                <XMark />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default RelatedPostPicker
