import { listBlogCategories, listBlogPosts } from "@lib/data/blog"
import { getRegion } from "@lib/data/regions"
import { getRegionalAlternates } from "@lib/util/seo"
import { Text } from "@modules/common/components/ui"
import CategoryFilter from "@modules/blog/components/category-filter"
import BlogPostCard from "@modules/blog/components/post-card"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ category?: string }>
}

export const revalidate = 60

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode } = await props.params

  return {
    title: "Journal",
    description:
      "Style guides, product stories and notes from the studio behind the collection.",
    alternates: await getRegionalAlternates(countryCode, "blog"),
  }
}

export default async function BlogPage(props: Props) {
  const { countryCode } = await props.params
  const { category } = await props.searchParams

  const region = await getRegion(countryCode)
  if (!region) {
    notFound()
  }

  const [categories, { posts, count }] = await Promise.all([
    listBlogCategories(),
    listBlogPosts({ category }),
  ])

  return (
    <div className="content-container py-12 small:py-20 flex flex-col gap-y-10">
      <div className="flex flex-col gap-y-4 max-w-2xl">
        <Text className="txt-compact-small-plus uppercase text-ui-fg-muted">
          Journal
        </Text>
        <h1 className="txt-compact-xlarge-plus">Stories from the studio</h1>
        <Text className="txt-medium text-ui-fg-subtle">
          Style guides, material notes and the products we keep coming back to.
        </Text>
      </div>

      <CategoryFilter categories={categories} active={category} />

      {posts.length === 0 ? (
        <div className="py-16 text-center">
          <Text className="txt-medium text-ui-fg-subtle">
            No articles published here yet.
          </Text>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 small:grid-cols-2 large:grid-cols-3 gap-x-8 gap-y-12">
            {posts.map((post) => (
              <BlogPostCard key={post.id} post={post} />
            ))}
          </div>
          <Text className="txt-small text-ui-fg-muted">
            {count} {count === 1 ? "article" : "articles"}
          </Text>
        </>
      )}
    </div>
  )
}
