import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_articles" ADD COLUMN "from_waku_blog" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_articles_v" ADD COLUMN "version_from_waku_blog" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_articles" DROP COLUMN "from_waku_blog";
  ALTER TABLE "payload"."_press_articles_v" DROP COLUMN "version_from_waku_blog";`)
}
