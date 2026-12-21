import { getBlogPost, listBlogPosts } from "@lib/data/blog"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getRegionalAlternates } from "@lib/util/seo"
import { toJsonLd } from "@lib/util/json-ld"
import { getSiteOrigin, STORE_NAME } from "@lib/util/site"
import { getProductPrice } from "@lib/util/get-product-price"
import { Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BlogProductCard from "@modules/blog/components/blog-product-card"
import BlogPostCard from "@modules/blog/components/post-card"
import Markdown from "@modules/blog/components/markdown"
import ArticleTableOfContents from "@modules/blog/components/article-table-of-contents"
import ShareArticleButton from "@modules/blog/components/share-article-button"
import {
  estimateReadingTime,
  getArticleHeadings,
} from "@modules/blog/lib/article"
import Thumbnail from "@modules/products/components/thumbnail"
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

  const alternates = await getRegionalAlternates(
    countryCode,
    `blog/${post.slug}`
  )
  const title = post.seo_title || post.title
  const description =
    post.seo_description || post.excerpt || `${post.title} | ${STORE_NAME}`

  return {
    title,
    description,
    alternates,
    openGraph: {
      type: "article",
      title,
      description,
      url: alternates.canonical,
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

  let relatedPosts = post.related_posts ?? []
  if (!post.related_post_ids?.length && post.category?.handle) {
    const { posts } = await listBlogPosts({
      category: post.category.handle,
      limit: 6,
    })
    relatedPosts = posts.filter((relatedPost) => relatedPost.slug !== post.slug)
  }
  relatedPosts = relatedPosts.slice(0, 3)

  const headings = getArticleHeadings(post.content)
  const readingTime = estimateReadingTime(post.content)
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
    <article className="content-container py-8 small:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />

      <header className="mx-auto flex w-full max-w-4xl flex-col gap-y-6">
        <LocalizedClientLink
          href="/blog"
          className="min-h-11 self-start txt-compact-small-plus text-ui-fg-muted hover:text-ui-fg-base"
        >
          Journal / All stories
        </LocalizedClientLink>

        <div className="flex flex-col gap-y-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 txt-compact-small text-ui-fg-muted">
            {post.category && (
              <LocalizedClientLink
                href={`/blog?category=${post.category.handle}`}
                className="text-ui-fg-interactive hover:underline"
              >
                {post.category.name}
              </LocalizedClientLink>
            )}
            {post.category && post.published_at && <span aria-hidden>·</span>}
            {post.published_at && <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>}
            <span aria-hidden>·</span>
            <span>{readingTime} min read</span>
          </div>
          <h1 className="text-balance text-3xl font-semibold leading-tight text-ui-fg-base small:text-4xl">
            {post.title}
          </h1>
          {post.excerpt && (
            <Text className="max-w-3xl text-large-regular text-ui-fg-subtle">
              {post.excerpt}
            </Text>
          )}
          <ShareArticleButton title={post.title} />
        </div>
      </header>

      {post.cover_image && (
        <figure className="relative mx-auto mt-8 aspect-[16/9] w-full max-w-6xl overflow-hidden rounded-large bg-ui-bg-subtle small:mt-12">
          <Image
            src={post.cover_image}
            alt={post.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 1280px"
            className="object-cover"
          />
        </figure>
      )}

      <div
        className={`mx-auto mt-8 grid w-full max-w-6xl grid-cols-1 gap-10 small:mt-12 ${
          headings.length || products.length
            ? "lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-16"
            : ""
        }`}
      >
        <main className="min-w-0">
          {headings.length > 0 && (
            <div className="mb-8 lg:hidden">
              <ArticleTableOfContents headings={headings} mode="mobile" />
            </div>
          )}
          <div id="article-body" className="mx-auto w-full max-w-3xl">
            <Markdown content={post.content} />
          </div>

          {products.length > 0 && (
            <section
              id="shop-the-story"
              className="mt-12 flex scroll-mt-24 flex-col gap-y-6 border-t border-ui-border-base pt-10"
            >
              <div className="flex flex-col gap-y-2">
                <Text className="txt-compact-small-plus uppercase text-ui-fg-muted">
                  Shop the story
                </Text>
                <h2 className="txt-compact-large-plus">
                  Products from this article
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-6 small:grid-cols-2">
                {products.map((product) => (
                  <BlogProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {relatedPosts.length > 0 && (
            <section className="mt-12 flex flex-col gap-y-6 border-t border-ui-border-base pt-10">
              <div className="flex flex-col gap-y-2">
                <Text className="txt-compact-small-plus uppercase text-ui-fg-muted">
                  Keep exploring
                </Text>
                <h2 className="txt-compact-large-plus">More stories</h2>
              </div>
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 small:grid-cols-2">
                {relatedPosts.map((relatedPost) => (
                  <BlogPostCard key={relatedPost.id} post={relatedPost} />
                ))}
              </div>
            </section>
          )}
        </main>

        {(headings.length > 0 || products.length > 0) && (
          <aside className="hidden min-w-0 lg:block">
            <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col gap-y-10 overflow-y-auto">
              {headings.length > 0 && (
                <ArticleTableOfContents
                  headings={headings}
                  mode="desktop"
                />
              )}
              {products.length > 0 && (
                <section className="flex flex-col gap-y-4 border-t border-ui-border-base pt-6">
                  <div className="flex flex-col gap-y-1">
                    <h2 className="txt-compact-medium-plus text-ui-fg-base">
                      Shop the story
                    </h2>
                    <Text className="txt-small text-ui-fg-muted">
                      Pieces featured in this article
                    </Text>
                  </div>
                  <ul className="flex flex-col gap-y-4">
                    {products.slice(0, 2).map((product) => {
                      const { cheapestPrice } = getProductPrice({ product })

                      return (
                        <li key={product.id}>
                          <LocalizedClientLink
                            href={`/products/${product.handle}`}
                            className="group flex items-center gap-x-3"
                          >
                            <div className="w-16 shrink-0">
                              <Thumbnail
                                thumbnail={product.thumbnail}
                                images={product.images}
                                alt={product.title}
                                size="small"
                              />
                            </div>
                            <div className="flex min-w-0 flex-col gap-y-1">
                              <Text className="line-clamp-2 txt-small text-ui-fg-base group-hover:text-ui-fg-interactive">
                                {product.title}
                              </Text>
                              {cheapestPrice && (
                                <Text className="txt-small text-ui-fg-muted">
                                  {cheapestPrice.calculated_price}
                                </Text>
                              )}
                            </div>
                          </LocalizedClientLink>
                        </li>
                      )
                    })}
                  </ul>
                  <a
                    href="#shop-the-story"
                    className="min-h-11 self-start text-small-regular text-ui-fg-interactive underline underline-offset-4 hover:text-ui-fg-interactive-hover"
                  >
                    View all products
                  </a>
                </section>
              )}
            </div>
          </aside>
        )}
      </div>
    </article>
  )
}
