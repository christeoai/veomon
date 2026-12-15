import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215103000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "return_request" add column if not exists "tracking_url" text null;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "return_request" drop column if exists "tracking_url";`
    )
  }
}
