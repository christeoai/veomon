import { getBlogPost } from "@lib/data/blog"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getSiteOrigin, STORE_NAME } from "@lib/util/site"
import { Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BlogProductCard from "@modules/blog/components/blog-product-card"
import Markdown from "@modules/blog/components/markdown"
import { HttpTypes } from "@medusajs/types"
import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ countryCode: string; slug: string }>
}

export const revalidate = 60

const formatDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date(value))
    : ""

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode, slug } = await props.params
  const post = await getBlogPost(slug)

  if (!post) {
    return { title: "Article not found" }
  }

  const origin = await getSiteOrigin()
  const url = `${origin}/${countryCode}/blog/${post.slug}`
  const title = post.seo_title || post.title
  const description =
    post.seo_description || post.excerpt || `${post.title} | ${STORE_NAME}`

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      images: post.cover_image ? [post.cover_image] : [],
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at ?? undefined,
    },
  }
}

export default async function BlogPostPage(props: Props) {
  const { countryCode, slug } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  const post = await getBlogPost(slug)
  if (!post) {
    notFound()
  }

  const productIds = (post.products ?? [])
    .map((product) => product.id)
    .filter(Boolean)

  let products: HttpTypes.StoreProduct[] = []

  if (productIds.length) {
    const { response } = await listProducts({
      countryCode,
      queryParams: {
        id: productIds,
        limit: productIds.length,
      },
    })

    products = [...response.products].sort(
      (a, b) =>
        productIds.indexOf(a.id as string) - productIds.indexOf(b.id as string)
    )
  }

  const origin = await getSiteOrigin()
  const articleUrl = `${origin}/${countryCode}/blog/${post.slug}`

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seo_description || post.excerpt || undefined,
    image: post.cover_image ? [post.cover_image] : undefined,
    datePublished: post.published_at ?? undefined,
    dateModified: post.updated_at ?? post.published_at ?? undefined,
    mainEntityOfPage: articleUrl,
    author: { "@type": "Organization", name: STORE_NAME },
    publisher: { "@type": "Organization", name: STORE_NAME },
  }

  return (
    <article className="content-container py-12 small:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-y-6">
        <LocalizedClientLink
          href="/blog"
          className="txt-compact-small-plus text-ui-fg-muted hover:text-ui-fg-base"
        >
          ← Back to the journal
        </LocalizedClientLink>

        <div className="flex flex-col gap-y-4">
          <div className="flex items-center gap-x-3 txt-compact-small text-ui-fg-muted">
            {post.category && <span>{post.category.name}</span>}
            {post.category && post.published_at && <span aria-hidden>·</span>}
            {post.published_at && <span>{formatDate(post.published_at)}</span>}
          </div>
          <h1 className="txt-compact-xlarge-plus">{post.title}</h1>
          {post.excerpt && (
            <Text className="txt-large text-ui-fg-subtle">{post.excerpt}</Text>
          )}
        </div>

        {post.cover_image && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-large bg-ui-bg-subtle">
            <Image
              src={post.cover_image}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 768px"
              className="object-cover"
            />
          </div>
        )}

        <Markdown content={post.content} />

        {products.length > 0 && (
          <section className="mt-8 flex flex-col gap-y-6 border-t border-ui-border-base pt-10">
            <div className="flex flex-col gap-y-2">
              <Text className="txt-compact-small-plus uppercase text-ui-fg-muted">
                Shop the story
              </Text>
              <h2 className="txt-compact-large-plus">
                Products from this article
              </h2>
            </div>
            <div className="grid grid-cols-1 small:grid-cols-2 gap-6">
              {products.map((product) => (
                <BlogProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  )
}
