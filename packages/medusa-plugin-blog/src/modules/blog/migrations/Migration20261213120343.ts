import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261213120343 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "blog_post" add column if not exists "related_posts" jsonb not null default '{"ids":[]}';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "blog_post" drop column if exists "related_posts";`);
  }

}
