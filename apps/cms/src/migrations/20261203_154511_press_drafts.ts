import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_press_drafts_kind" AS ENUM('article', 'episode');
  CREATE TYPE "payload"."enum__press_drafts_v_version_kind" AS ENUM('article', 'episode');
  CREATE TABLE "payload"."press_drafts" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "kind" "payload"."enum_press_drafts_kind" DEFAULT 'article' NOT NULL,
    "body" jsonb,
    "summary" jsonb,
    "credits" jsonb,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload"."_press_drafts_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_title" varchar NOT NULL,
    "version_kind" "payload"."enum__press_drafts_v_version_kind" DEFAULT 'article' NOT NULL,
    "version_body" jsonb,
    "version_summary" jsonb,
    "version_credits" jsonb,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "payload"."_press_drafts_v" ADD CONSTRAINT "_press_drafts_v_parent_id_press_drafts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_drafts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "press_drafts_updated_at_idx" ON "payload"."press_drafts" USING btree ("updated_at");
  CREATE INDEX "press_drafts_created_at_idx" ON "payload"."press_drafts" USING btree ("created_at");
  CREATE INDEX "_press_drafts_v_parent_idx" ON "payload"."_press_drafts_v" USING btree ("parent_id");
  CREATE INDEX "_press_drafts_v_version_version_updated_at_idx" ON "payload"."_press_drafts_v" USING btree ("version_updated_at");
  CREATE INDEX "_press_drafts_v_version_version_created_at_idx" ON "payload"."_press_drafts_v" USING btree ("version_created_at");
  CREATE INDEX "_press_drafts_v_created_at_idx" ON "payload"."_press_drafts_v" USING btree ("created_at");
  CREATE INDEX "_press_drafts_v_updated_at_idx" ON "payload"."_press_drafts_v" USING btree ("updated_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."press_drafts" CASCADE;
  DROP TABLE "payload"."_press_drafts_v" CASCADE;
  DROP TYPE "payload"."enum_press_drafts_kind";
  DROP TYPE "payload"."enum__press_drafts_v_version_kind";`)
}
