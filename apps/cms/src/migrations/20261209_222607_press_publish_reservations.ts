import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."site_publish_reservations" ADD COLUMN "expires_at" timestamp(3) with time zone;
  UPDATE "payload"."site_publish_reservations" SET "key" = "environment", "expires_at" = "created_at" + INTERVAL '10 minutes';
  ALTER TABLE "payload"."site_publish_reservations" ALTER COLUMN "expires_at" SET NOT NULL;
  CREATE INDEX "site_publish_reservations_expires_at_idx" ON "payload"."site_publish_reservations" USING btree ("expires_at");`)
}

export async function down({
  db,
  payload,
  req,
}: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "payload"."site_publish_reservations" WHERE "token" NOT IN (SELECT "token" FROM "payload"."site_publish_reservations" ORDER BY "created_at" DESC LIMIT 1);
  UPDATE "payload"."site_publish_reservations" SET "key" = 'site';
  DROP INDEX "payload"."site_publish_reservations_expires_at_idx";
  ALTER TABLE "payload"."site_publish_reservations" DROP COLUMN "expires_at";`)
}
