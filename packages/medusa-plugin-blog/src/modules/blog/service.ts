import { MedusaService } from "@medusajs/framework/utils"
import Category from "./models/category"
import Media from "./models/media"
import Post from "./models/post"

class BlogModuleService extends MedusaService({
  BlogPost: Post,
  BlogCategory: Category,
  BlogMedia: Media,
}) {}

export default BlogModuleService
