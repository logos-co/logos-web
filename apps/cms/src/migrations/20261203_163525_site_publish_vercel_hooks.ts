import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payload"."site_publish_settings" (
    "id" serial PRIMARY KEY NOT NULL,
    "staging_hook_encrypted" varchar,
    "live_hook_encrypted" varchar,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  ALTER TABLE "payload"."site_publish_reservations" ADD COLUMN "provider" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."site_publish_settings" CASCADE;
  ALTER TABLE "payload"."site_publish_reservations" DROP COLUMN "provider";`)
}
