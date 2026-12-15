import { model } from "@medusajs/framework/utils"
import Category from "./category"

export enum PostStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
}

const Post = model.define("blog_post", {
  id: model.id({ prefix: "bpost" }).primaryKey(),
  title: model.text(),
  slug: model.text().unique(),
  excerpt: model.text().nullable(),
  content: model.text(),
  status: model.enum(PostStatus).default(PostStatus.DRAFT),
  featured: model.boolean().default(false),
  cover_image: model.text().nullable(),
  seo_title: model.text().nullable(),
  seo_description: model.text().nullable(),
  related_posts: model.json().default({ ids: [] }),
  published_at: model.dateTime().nullable(),
  category: model
    .belongsTo(() => Category, {
      mappedBy: "posts",
    })
    .nullable(),
})

export default Post
