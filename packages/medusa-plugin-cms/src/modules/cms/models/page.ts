import { model } from "@medusajs/framework/utils"

export enum PageStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
}

/**
 * A CMS page. `content_json` holds the Puck data payload
 * (`{ content: [], root: {} }`) produced by the visual editor.
 */
const Page = model.define("cms_page", {
  id: model.id({ prefix: "cmspage" }).primaryKey(),
  title: model.text(),
  slug: model.text().unique(),
  content_json: model.json(),
  status: model.enum(PageStatus).default(PageStatus.DRAFT),
  seo_title: model.text().nullable(),
  seo_description: model.text().nullable(),
  seo_image: model.text().nullable(),
  noindex: model.boolean().default(false),
  published_at: model.dateTime().nullable(),
})

export default Page
