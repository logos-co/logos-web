import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_articles" ADD COLUMN "cover_image_alt" varchar;
  ALTER TABLE "payload"."press_articles" ADD COLUMN "cover_image_caption" varchar;
  ALTER TABLE "payload"."press_articles" ADD COLUMN "cover_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."press_articles" ADD COLUMN "og_image_alt" varchar;
  ALTER TABLE "payload"."press_articles" ADD COLUMN "og_image_caption" varchar;
  ALTER TABLE "payload"."press_articles" ADD COLUMN "og_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_cover_image_alt" varchar;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_cover_image_caption" varchar;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_cover_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_og_image_alt" varchar;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_og_image_caption" varchar;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_og_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "cover_image_alt" varchar;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "cover_image_caption" varchar;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "cover_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "og_image_alt" varchar;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "og_image_caption" varchar;
  ALTER TABLE "payload"."press_episodes" ADD COLUMN "og_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_cover_image_alt" varchar;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_cover_image_caption" varchar;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_cover_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_og_image_alt" varchar;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_og_image_caption" varchar;
  ALTER TABLE "payload"."_press_episodes_v" ADD COLUMN "version_og_image_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."press_shows" ADD COLUMN "logo_alt" varchar;
  ALTER TABLE "payload"."press_shows" ADD COLUMN "logo_caption" varchar;
  ALTER TABLE "payload"."press_shows" ADD COLUMN "logo_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_shows_v" ADD COLUMN "version_logo_alt" varchar;
  ALTER TABLE "payload"."_press_shows_v" ADD COLUMN "version_logo_caption" varchar;
  ALTER TABLE "payload"."_press_shows_v" ADD COLUMN "version_logo_decorative" boolean DEFAULT false;
  ALTER TABLE "payload"."press_authors" ADD COLUMN "avatar_alt" varchar;
  ALTER TABLE "payload"."press_authors" ADD COLUMN "avatar_caption" varchar;
  ALTER TABLE "payload"."press_authors" ADD COLUMN "avatar_decorative" boolean DEFAULT false;`)
}

export async function down({
  db,
  payload,
  req,
}: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_articles" DROP COLUMN "cover_image_alt";
  ALTER TABLE "payload"."press_articles" DROP COLUMN "cover_image_caption";
  ALTER TABLE "payload"."press_articles" DROP COLUMN "cover_image_decorative";
  ALTER TABLE "payload"."press_articles" DROP COLUMN "og_image_alt";
  ALTER TABLE "payload"."press_articles" DROP COLUMN "og_image_caption";
  ALTER TABLE "payload"."press_articles" DROP COLUMN "og_image_decorative";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_cover_image_alt";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_cover_image_caption";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_cover_image_decorative";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_og_image_alt";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_og_image_caption";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_og_image_decorative";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "cover_image_alt";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "cover_image_caption";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "cover_image_decorative";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "og_image_alt";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "og_image_caption";
  ALTER TABLE "payload"."press_episodes" DROP COLUMN "og_image_decorative";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_cover_image_alt";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_cover_image_caption";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_cover_image_decorative";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_og_image_alt";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_og_image_caption";
  ALTER TABLE "payload"."_press_episodes_v" DROP COLUMN "version_og_image_decorative";
  ALTER TABLE "payload"."press_shows" DROP COLUMN "logo_alt";
  ALTER TABLE "payload"."press_shows" DROP COLUMN "logo_caption";
  ALTER TABLE "payload"."press_shows" DROP COLUMN "logo_decorative";
  ALTER TABLE "payload"."_press_shows_v" DROP COLUMN "version_logo_alt";
  ALTER TABLE "payload"."_press_shows_v" DROP COLUMN "version_logo_caption";
  ALTER TABLE "payload"."_press_shows_v" DROP COLUMN "version_logo_decorative";
  ALTER TABLE "payload"."press_authors" DROP COLUMN "avatar_alt";
  ALTER TABLE "payload"."press_authors" DROP COLUMN "avatar_caption";
  ALTER TABLE "payload"."press_authors" DROP COLUMN "avatar_decorative";`)
}
