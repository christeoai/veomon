import { model } from "@medusajs/framework/utils"
import Post from "./post"

const Category = model.define("blog_category", {
  id: model.id({ prefix: "bcat" }).primaryKey(),
  name: model.text(),
  handle: model.text().unique(),
  description: model.text().nullable(),
  rank: model.number().default(0),
  posts: model.hasMany(() => Post, {
    mappedBy: "category",
  }),
})

export default Category
