import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127090000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "cms_page" ("id" text not null, "title" text not null, "slug" text not null, "content_json" jsonb not null, "status" text check ("status" in ('draft', 'published')) not null default 'draft', "seo_title" text null, "seo_description" text null, "published_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cms_page_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cms_page_slug_unique" ON "cms_page" ("slug") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cms_page_status" ON "cms_page" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cms_page_deleted_at" ON "cms_page" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cms_page" cascade;`);
  }

}
