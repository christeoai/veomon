import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261128100000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "cms_site_layout" ("id" text not null, "brand_name" text not null, "logo_url" text null, "announcement" text null, "nav_links" jsonb not null, "footer_columns" jsonb not null, "social_links" jsonb not null, "copyright" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cms_site_layout_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cms_site_layout_deleted_at" ON "cms_site_layout" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cms_site_layout" cascade;`);
  }

}
