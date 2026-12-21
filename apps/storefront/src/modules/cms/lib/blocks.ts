import type { CmsPage } from "@lib/data/cms"

type CmsBlockNode = { type: string; props: Record<string, unknown> }

/**
 * Walks the page tree. Slot content is stored inline as arrays of blocks on the
 * parent's props, so product bindings inside Sections and Columns are found too.
 */
export const forEachBlock = (
  value: unknown,
  visit: (block: CmsBlockNode) => void
): void => {
  if (Array.isArray(value)) {
    value.forEach((entry) => forEachBlock(entry, visit))
    return
  }

  if (!value || typeof value !== "object") {
    return
  }

  const node = value as Record<string, unknown>
  if (
    typeof node.type === "string" &&
    node.props &&
    typeof node.props === "object"
  ) {
    visit(node as unknown as CmsBlockNode)
    forEachBlock(node.props, visit)
    return
  }

  Object.values(node).forEach((entry) => forEachBlock(entry, visit))
}

const toImageUrl = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined
  }
  return value.trim() || undefined
}

/**
 * Open Graph image: the image set in the page settings, else the first image
 * in the page blocks.
 */
export const getCmsPageImage = (page: CmsPage): string | undefined => {
  const configured = toImageUrl(page.seo_image)
  if (configured) {
    return configured
  }

  let image: string | undefined

  forEachBlock(page.content_json?.content, (block) => {
    if (image) {
      return
    }
    const { props } = block
    const itemImages = Array.isArray(props.items)
      ? props.items.map(
          (item) => (item as { imageUrl?: unknown } | null)?.imageUrl
        )
      : []

    image = [props.imageUrl, ...itemImages]
      .map(toImageUrl)
      .find((url): url is string => Boolean(url))
  })

  return image
}
