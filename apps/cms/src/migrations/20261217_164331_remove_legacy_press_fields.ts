import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_articles" ADD COLUMN "feed_guid" varchar;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_feed_guid" varchar;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "feed_guid" varchar;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_feed_guid" varchar;
  UPDATE "payload"."press_articles" SET "feed_guid" = "legacy_id"::text WHERE "legacy_id" IS NOT NULL;
  UPDATE "payload"."_press_articles_v" SET "version_feed_guid" = "version_legacy_id"::text WHERE "version_legacy_id" IS NOT NULL;
  UPDATE "payload"."press_episodes" SET "feed_guid" = "legacy_id"::text WHERE "legacy_id" IS NOT NULL;
  UPDATE "payload"."_press_episodes_v" SET "version_feed_guid" = "version_legacy_id"::text WHERE "version_legacy_id" IS NOT NULL;
  ALTER TABLE "payload"."press_articles" DROP COLUMN "from_waku_blog";
  ALTER TABLE "payload"."press_articles" DROP COLUMN "legacy_id";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_from_waku_blog";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_legacy_id";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "legacy_id";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_legacy_id";
  ALTER TABLE "payload"."press_shows" DROP COLUMN "legacy_id";
  ALTER TABLE "payload"."_press_shows_v" DROP COLUMN "version_legacy_id";
  ALTER TABLE "payload"."press_authors" DROP COLUMN "legacy_id";
  ALTER TABLE "payload"."press_tags" DROP COLUMN "legacy_id";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_articles" ADD COLUMN "from_waku_blog" boolean DEFAULT false;
  ALTER TABLE "payload"."press_articles" ADD COLUMN "legacy_id" numeric;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_from_waku_blog" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_legacy_id" numeric;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "legacy_id" numeric;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_legacy_id" numeric;
  ALTER TABLE "payload"."press_shows" ADD COLUMN "legacy_id" numeric;
  ALTER TABLE "payload"."_press_shows_v" ADD COLUMN "version_legacy_id" numeric;
  ALTER TABLE "payload"."press_authors" ADD COLUMN "legacy_id" numeric;
  ALTER TABLE "payload"."press_tags" ADD COLUMN "legacy_id" numeric;
  UPDATE "payload"."press_articles" SET "legacy_id" = "feed_guid"::numeric WHERE "feed_guid" ~ '^[0-9]+$';
  UPDATE "payload"."_press_articles_v" SET "version_legacy_id" = "version_feed_guid"::numeric WHERE "version_feed_guid" ~ '^[0-9]+$';
  UPDATE "payload"."press_episodes" SET "legacy_id" = "feed_guid"::numeric WHERE "feed_guid" ~ '^[0-9]+$';
  UPDATE "payload"."_press_episodes_v" SET "version_legacy_id" = "version_feed_guid"::numeric WHERE "version_feed_guid" ~ '^[0-9]+$';
  ALTER TABLE "payload"."press_articles" DROP COLUMN "feed_guid";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_feed_guid";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "feed_guid";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_feed_guid";`)
}
