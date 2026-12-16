import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215141410 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "erasure_request" ("id" text not null, "customer_id" text not null, "token_hash" text not null, "status" text check ("status" in ('pending', 'completed', 'expired')) not null default 'pending', "expires_at" timestamptz not null, "completed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "erasure_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_erasure_request_deleted_at" ON "erasure_request" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "erasure_request" cascade;`);
  }

}
