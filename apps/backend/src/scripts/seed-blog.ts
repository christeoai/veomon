/**
 * Demo blog content. Creates two categories, two published posts and links
 * them to the first products in the catalogue. Cover images live in
 * `apps/backend/static/blog/`.
 *
 *   pnpm --filter @dtc/backend run seed:blog
 *
 * Re-running does not change content that already exists (matched by
 * handle/slug), but it does point an existing post at its local cover image.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

type BlogService = {
  listBlogCategories: (filters: Record<string, unknown>) => Promise<{ id: string }[]>
  listBlogPosts: (
    filters: Record<string, unknown>
  ) => Promise<{ id: string; cover_image?: string | null }[]>
  createBlogCategories: (data: Record<string, unknown>) => Promise<{ id: string }>
  createBlogPosts: (data: Record<string, unknown>) => Promise<{ id: string }>
  updateBlogPosts: (data: Record<string, unknown>) => Promise<unknown>
}

const CATEGORIES = [
  {
    name: "Style Guides",
    handle: "style-guides",
    description: "How to wear the collection, piece by piece.",
    rank: 0,
  },
  {
    name: "Product Stories",
    handle: "product-stories",
    description: "The materials and people behind our essentials.",
    rank: 1,
  },
]

const POSTS = [
  {
    title: "Five ways to style the everyday tee",
    slug: "five-ways-to-style-the-everyday-tee",
    categoryHandle: "style-guides",
    excerpt:
      "One tee, five outfits. Our stylists break down the looks we keep coming back to.",
    coverImage: "blog/five-ways-to-style-the-everyday-tee.png",
    featured: true,
    content: `## Start with the fit

The everyday tee is cut for movement: a relaxed shoulder, a clean hem, and
enough length to tuck. Treat it as a base layer and let the rest of the outfit
do the talking.

### 1. Tailored and relaxed

Pair it with a tailored trouser and a leather belt. The contrast between the
soft cotton and the sharp crease is the whole point.

### 2. Under a overshirt

An unbuttoned overshirt adds structure without weight. Roll the sleeves once,
and keep the tee plain.

### 3. With denim

A straight-leg jean and a white tee is a classic for a reason. Add a cap and
you are done.

### 4. Layered for cooler days

A merino sweatshirt over the shoulders, tied at the chest, keeps the look
casual and warm.

### 5. Dressed up

Tuck the tee into pleated trousers, add a simple chain, and swap sneakers for
derbies.`,
    productCount: 3,
  },
  {
    title: "Why we chose merino for winter layers",
    slug: "why-we-chose-merino-for-winter-layers",
    categoryHandle: "product-stories",
    excerpt:
      "Temperature regulation, softness and a lower environmental footprint: a closer look at our merino.",
    coverImage: "blog/why-we-chose-merino-for-winter-layers.png",
    featured: false,
    content: `## A fibre that works with the body

Merino regulates temperature: it traps warmth when it is cold and releases
heat when it is not. That makes it ideal for the in-between months.

## Built to last

We knit our merino at a tighter gauge so it holds its shape through repeated
wear. Wash cold, dry flat, and it will keep its hand-feel for years.

> Good layers are the ones you forget you are wearing.

## The collection

The winter range uses merino in sweatshirts, beanies and socks. Each piece is
designed to work with the rest of the wardrobe, not just for one season.`,
    productCount: 2,
  },
]

export default async function seedBlog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const blog = container.resolve("blog") as BlogService
  const backendUrl = (
    process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"
  ).replace(/\/$/, "")

  const categoryIds = new Map<string, string>()

  for (const category of CATEGORIES) {
    const existing = await blog.listBlogCategories({ handle: category.handle })

    if (existing.length) {
      categoryIds.set(category.handle, existing[0].id)
      continue
    }

    const created = await blog.createBlogCategories(category)
    categoryIds.set(category.handle, created.id)
    logger.info(`Created blog category "${category.name}"`)
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id"],
    pagination: { take: 10, order: { created_at: "DESC" } },
  })

  if (!products.length) {
    logger.warn(
      "No products found. Run the demo product seed first to link products to the posts."
    )
  }

  for (const post of POSTS) {
    const existing = await blog.listBlogPosts({ slug: post.slug })
    const coverImage = `${backendUrl}/static/${post.coverImage}`
    let postId: string

    if (existing.length) {
      postId = existing[0].id

      if (existing[0].cover_image !== coverImage) {
        await blog.updateBlogPosts({ id: postId, cover_image: coverImage })
        logger.info(`Updated the cover image on "${post.slug}"`)
      } else {
        logger.info(`Blog post "${post.slug}" already exists`)
      }
    } else {
      const created = await blog.createBlogPosts({
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        status: "published",
        featured: post.featured,
        cover_image: coverImage,
        seo_title: post.title,
        seo_description: post.excerpt,
        published_at: new Date(),
        category_id: categoryIds.get(post.categoryHandle),
      })

      postId = created.id
      logger.info(`Created blog post "${post.title}"`)
    }

    const { data: linkedPosts } = await query.graph({
      entity: "blog_post",
      fields: ["id", "products.id"],
      filters: { id: postId },
    })
    const alreadyLinked = new Set(
      (
        (linkedPosts[0] as { products?: { id: string }[] } | undefined)
          ?.products ?? []
      ).map((product) => product.id)
    )

    const targets = products
      .slice(0, post.productCount)
      .filter((product) => !alreadyLinked.has(product.id))

    for (const product of targets) {
      await link.create({
        blog: { blog_post_id: postId },
        [Modules.PRODUCT]: { product_id: product.id },
      })
    }

    logger.info(
      `Linked ${targets.length} product(s) to "${post.title}"`
    )
  }

  logger.info("Blog seed complete.")
}
