import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261126145800 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "blog_media" drop constraint if exists "blog_media_file_id_unique";`);
    this.addSql(`create table if not exists "blog_media" ("id" text not null, "file_id" text not null, "url" text not null, "filename" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "blog_media_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_blog_media_file_id_unique" ON "blog_media" ("file_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_blog_media_deleted_at" ON "blog_media" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "blog_media" cascade;`);
  }

}
