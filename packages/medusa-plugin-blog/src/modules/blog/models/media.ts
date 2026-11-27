import { model } from "@medusajs/framework/utils"

const Media = model.define("blog_media", {
  id: model.id({ prefix: "bmed" }).primaryKey(),
  file_id: model.text().unique(),
  url: model.text(),
  filename: model.text(),
})

export default Media
