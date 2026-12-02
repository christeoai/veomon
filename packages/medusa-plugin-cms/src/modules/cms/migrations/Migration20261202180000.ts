import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202180000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cms_site_layout" add column if not exists "vat_number" text null, add column if not exists "company_address" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "cms_site_layout" drop column if exists "vat_number", drop column if exists "company_address";`);
  }

}
