import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "blog_post",
    fields: [
      "id",
      "title",
      "slug",
      "excerpt",
      "content",
      "cover_image",
      "featured",
      "seo_title",
      "seo_description",
      "related_posts",
      "published_at",
      "created_at",
      "updated_at",
      "category.id",
      "category.name",
      "category.handle",
      "products.id",
    ],
    filters: {
      slug: req.params.slug,
      status: "published",
    },
  })

  const post = data[0]
  if (!post) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Blog post "${req.params.slug}" was not found`
    )
  }

  const storedRelatedPostIds = post.related_posts?.ids
  const relatedPostIds = Array.isArray(storedRelatedPostIds)
    ? Array.from(
        new Set(
          storedRelatedPostIds.filter(
            (id): id is string => typeof id === "string" && id !== post.id
          )
        )
      )
    : []

  let relatedPosts: unknown[] = []
  if (relatedPostIds.length) {
    const { data } = await query.graph({
      entity: "blog_post",
      fields: [
        "id",
        "title",
        "slug",
        "excerpt",
        "cover_image",
        "published_at",
        "category.name",
        "category.handle",
      ],
      filters: {
        id: relatedPostIds,
        status: "published",
      },
    })
    const postsById = new Map(
      data.map((relatedPost) => [relatedPost.id, relatedPost])
    )
    relatedPosts = relatedPostIds
      .map((id) => postsById.get(id))
      .filter((relatedPost) => relatedPost !== undefined)
  }

  res.json({
    post: {
      ...post,
      related_post_ids: relatedPostIds,
      related_posts: relatedPosts,
    },
  })
}
