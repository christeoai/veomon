export type ArticleHeading = {
  id: string
  title: string
}

export const headingSlug = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "") || "section"

const headingText = (value: string) =>
  value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/[*_~`]/g, "")
    .replace(/\\([\\`*_{}[\]()#+.!>])/g, "$1")
    .trim()

export const getArticleHeadings = (content: string): ArticleHeading[] => {
  const headings: ArticleHeading[] = []
  const slugCounts = new Map<string, number>()
  let codeFence: { character: string; length: number } | undefined

  for (const line of content.split(/\r?\n/)) {
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (fence) {
      const character = fence[1][0]
      if (!codeFence) {
        codeFence = { character, length: fence[1].length }
      } else if (
        codeFence.character === character &&
        fence[1].length >= codeFence.length
      ) {
        codeFence = undefined
      }
      continue
    }

    if (codeFence) {
      continue
    }

    const match = line.match(/^\s{0,3}##(?!#)\s+(.+?)\s*#*\s*$/)
    if (!match) {
      continue
    }

    const title = headingText(match[1])
    if (!title) {
      continue
    }

    const baseId = headingSlug(title)
    const count = slugCounts.get(baseId) ?? 0
    slugCounts.set(baseId, count + 1)
    headings.push({
      id: count ? `${baseId}-${count + 1}` : baseId,
      title,
    })
  }

  return headings
}

export const estimateReadingTime = (content: string) => {
  const readableContent = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~`]/g, " ")
  const wordCount = readableContent.match(/[\p{L}\p{N}]+/gu)?.length ?? 0

  return Math.max(1, Math.ceil(wordCount / 200))
}
