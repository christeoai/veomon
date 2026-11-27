import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import BlogModule from "../modules/blog"

/**
 * Many-to-many: a post can showcase several products and a product can appear
 * in several posts. Both sides use `isList` for that cardinality.
 */
export default defineLink(
  {
    linkable: BlogModule.linkable.blogPost,
    isList: true,
  },
  {
    linkable: ProductModule.linkable.product,
    isList: true,
  }
)
