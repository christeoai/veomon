import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261221120000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cms_page" add column if not exists "seo_image" text null, add column if not exists "noindex" boolean not null default false;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "cms_page" drop column if exists "seo_image", drop column if exists "noindex";`);
  }
}
