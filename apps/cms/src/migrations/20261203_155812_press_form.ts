import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_press_drafts_channels_channel" AS ENUM('Spotify', 'Youtube', 'Simplecast', 'Google Podcasts', 'Apple Podcasts');
  CREATE TYPE "payload"."enum__press_drafts_v_version_channels_channel" AS ENUM('Spotify', 'Youtube', 'Simplecast', 'Google Podcasts', 'Apple Podcasts');
  CREATE TABLE "payload"."press_drafts_channels" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "channel" "payload"."enum_press_drafts_channels_channel",
    "link" varchar NOT NULL
  );

  CREATE TABLE "payload"."press_drafts_blocks_rich_text" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "_path" text NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "body" jsonb,
    "block_name" varchar
  );

  CREATE TABLE "payload"."press_drafts_blocks_code_block" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "_path" text NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "language" varchar,
    "code" varchar,
    "block_name" varchar
  );

  CREATE TABLE "payload"."press_drafts_blocks_interactive_embed" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "_path" text NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "title" varchar,
    "full_html" varchar,
    "html" varchar,
    "css" varchar,
    "js" varchar,
    "height" numeric,
    "block_name" varchar
  );

  CREATE TABLE "payload"."press_drafts_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "press_authors_id" integer,
    "press_tags_id" integer,
    "press_drafts_id" integer
  );

  CREATE TABLE "payload"."_press_drafts_v_version_channels" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "channel" "payload"."enum__press_drafts_v_version_channels_channel",
    "link" varchar NOT NULL,
    "_uuid" varchar
  );

  CREATE TABLE "payload"."_press_drafts_v_blocks_rich_text" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "_path" text NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "body" jsonb,
    "_uuid" varchar,
    "block_name" varchar
  );

  CREATE TABLE "payload"."_press_drafts_v_blocks_code_block" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "_path" text NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "language" varchar,
    "code" varchar,
    "_uuid" varchar,
    "block_name" varchar
  );

  CREATE TABLE "payload"."_press_drafts_v_blocks_interactive_embed" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "_path" text NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar,
    "full_html" varchar,
    "html" varchar,
    "css" varchar,
    "js" varchar,
    "height" numeric,
    "_uuid" varchar,
    "block_name" varchar
  );

  CREATE TABLE "payload"."_press_drafts_v_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "press_authors_id" integer,
    "press_tags_id" integer,
    "press_drafts_id" integer
  );

  CREATE TABLE "payload"."press_authors" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "email_address" varchar,
    "avatar_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload"."press_tags" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload"."press_shows" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "generate_slug" boolean DEFAULT true,
    "slug" varchar NOT NULL,
    "logo_id" integer,
    "description" jsonb,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload"."press_shows_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "press_authors_id" integer
  );

  CREATE TABLE "payload"."_press_shows_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_name" varchar NOT NULL,
    "version_generate_slug" boolean DEFAULT true,
    "version_slug" varchar NOT NULL,
    "version_logo_id" integer,
    "version_description" jsonb,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload"."_press_shows_v_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "press_authors_id" integer
  );

  ALTER TABLE "payload"."press_drafts" ADD COLUMN "featured" boolean DEFAULT false;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "subtitle" varchar;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "generate_slug" boolean DEFAULT true;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "slug" varchar;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "publish_date" timestamp(3) with time zone;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "episode_number" numeric;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "podcast_show_id" integer;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "cover_image_id" integer;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "discourse_topic_id" numeric;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "html_file" jsonb;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "markdown_body" varchar;
  ALTER TABLE "payload"."press_drafts" ADD COLUMN "og_image_id" integer;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_featured" boolean DEFAULT false;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_subtitle" varchar;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_generate_slug" boolean DEFAULT true;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_slug" varchar;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_publish_date" timestamp(3) with time zone;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_episode_number" numeric;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_podcast_show_id" integer;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_cover_image_id" integer;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_discourse_topic_id" numeric;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_html_file" jsonb;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_markdown_body" varchar;
  ALTER TABLE "payload"."_press_drafts_v" ADD COLUMN "version_og_image_id" integer;
  ALTER TABLE "payload"."press_drafts_channels" ADD CONSTRAINT "press_drafts_channels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_blocks_rich_text" ADD CONSTRAINT "press_drafts_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_blocks_code_block" ADD CONSTRAINT "press_drafts_blocks_code_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_blocks_interactive_embed" ADD CONSTRAINT "press_drafts_blocks_interactive_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_rels" ADD CONSTRAINT "press_drafts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_rels" ADD CONSTRAINT "press_drafts_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_rels" ADD CONSTRAINT "press_drafts_rels_press_tags_fk" FOREIGN KEY ("press_tags_id") REFERENCES "payload"."press_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts_rels" ADD CONSTRAINT "press_drafts_rels_press_drafts_fk" FOREIGN KEY ("press_drafts_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_version_channels" ADD CONSTRAINT "_press_drafts_v_version_channels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_drafts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_blocks_rich_text" ADD CONSTRAINT "_press_drafts_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_drafts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_blocks_code_block" ADD CONSTRAINT "_press_drafts_v_blocks_code_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_drafts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_blocks_interactive_embed" ADD CONSTRAINT "_press_drafts_v_blocks_interactive_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_drafts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_rels" ADD CONSTRAINT "_press_drafts_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_press_drafts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_rels" ADD CONSTRAINT "_press_drafts_v_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_rels" ADD CONSTRAINT "_press_drafts_v_rels_press_tags_fk" FOREIGN KEY ("press_tags_id") REFERENCES "payload"."press_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v_rels" ADD CONSTRAINT "_press_drafts_v_rels_press_drafts_fk" FOREIGN KEY ("press_drafts_id") REFERENCES "payload"."press_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_authors" ADD CONSTRAINT "press_authors_avatar_id_media_id_fk" FOREIGN KEY ("avatar_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_shows" ADD CONSTRAINT "press_shows_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_shows_rels" ADD CONSTRAINT "press_shows_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_shows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_shows_rels" ADD CONSTRAINT "press_shows_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v" ADD CONSTRAINT "_press_shows_v_parent_id_press_shows_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_shows"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v" ADD CONSTRAINT "_press_shows_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v_rels" ADD CONSTRAINT "_press_shows_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_press_shows_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v_rels" ADD CONSTRAINT "_press_shows_v_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "press_drafts_channels_order_idx" ON "payload"."press_drafts_channels" USING btree ("_order");
  CREATE INDEX "press_drafts_channels_parent_id_idx" ON "payload"."press_drafts_channels" USING btree ("_parent_id");
  CREATE INDEX "press_drafts_blocks_rich_text_order_idx" ON "payload"."press_drafts_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "press_drafts_blocks_rich_text_parent_id_idx" ON "payload"."press_drafts_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "press_drafts_blocks_rich_text_path_idx" ON "payload"."press_drafts_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "press_drafts_blocks_code_block_order_idx" ON "payload"."press_drafts_blocks_code_block" USING btree ("_order");
  CREATE INDEX "press_drafts_blocks_code_block_parent_id_idx" ON "payload"."press_drafts_blocks_code_block" USING btree ("_parent_id");
  CREATE INDEX "press_drafts_blocks_code_block_path_idx" ON "payload"."press_drafts_blocks_code_block" USING btree ("_path");
  CREATE INDEX "press_drafts_blocks_interactive_embed_order_idx" ON "payload"."press_drafts_blocks_interactive_embed" USING btree ("_order");
  CREATE INDEX "press_drafts_blocks_interactive_embed_parent_id_idx" ON "payload"."press_drafts_blocks_interactive_embed" USING btree ("_parent_id");
  CREATE INDEX "press_drafts_blocks_interactive_embed_path_idx" ON "payload"."press_drafts_blocks_interactive_embed" USING btree ("_path");
  CREATE INDEX "press_drafts_rels_order_idx" ON "payload"."press_drafts_rels" USING btree ("order");
  CREATE INDEX "press_drafts_rels_parent_idx" ON "payload"."press_drafts_rels" USING btree ("parent_id");
  CREATE INDEX "press_drafts_rels_path_idx" ON "payload"."press_drafts_rels" USING btree ("path");
  CREATE INDEX "press_drafts_rels_press_authors_id_idx" ON "payload"."press_drafts_rels" USING btree ("press_authors_id");
  CREATE INDEX "press_drafts_rels_press_tags_id_idx" ON "payload"."press_drafts_rels" USING btree ("press_tags_id");
  CREATE INDEX "press_drafts_rels_press_drafts_id_idx" ON "payload"."press_drafts_rels" USING btree ("press_drafts_id");
  CREATE INDEX "_press_drafts_v_version_channels_order_idx" ON "payload"."_press_drafts_v_version_channels" USING btree ("_order");
  CREATE INDEX "_press_drafts_v_version_channels_parent_id_idx" ON "payload"."_press_drafts_v_version_channels" USING btree ("_parent_id");
  CREATE INDEX "_press_drafts_v_blocks_rich_text_order_idx" ON "payload"."_press_drafts_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_press_drafts_v_blocks_rich_text_parent_id_idx" ON "payload"."_press_drafts_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_press_drafts_v_blocks_rich_text_path_idx" ON "payload"."_press_drafts_v_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "_press_drafts_v_blocks_code_block_order_idx" ON "payload"."_press_drafts_v_blocks_code_block" USING btree ("_order");
  CREATE INDEX "_press_drafts_v_blocks_code_block_parent_id_idx" ON "payload"."_press_drafts_v_blocks_code_block" USING btree ("_parent_id");
  CREATE INDEX "_press_drafts_v_blocks_code_block_path_idx" ON "payload"."_press_drafts_v_blocks_code_block" USING btree ("_path");
  CREATE INDEX "_press_drafts_v_blocks_interactive_embed_order_idx" ON "payload"."_press_drafts_v_blocks_interactive_embed" USING btree ("_order");
  CREATE INDEX "_press_drafts_v_blocks_interactive_embed_parent_id_idx" ON "payload"."_press_drafts_v_blocks_interactive_embed" USING btree ("_parent_id");
  CREATE INDEX "_press_drafts_v_blocks_interactive_embed_path_idx" ON "payload"."_press_drafts_v_blocks_interactive_embed" USING btree ("_path");
  CREATE INDEX "_press_drafts_v_rels_order_idx" ON "payload"."_press_drafts_v_rels" USING btree ("order");
  CREATE INDEX "_press_drafts_v_rels_parent_idx" ON "payload"."_press_drafts_v_rels" USING btree ("parent_id");
  CREATE INDEX "_press_drafts_v_rels_path_idx" ON "payload"."_press_drafts_v_rels" USING btree ("path");
  CREATE INDEX "_press_drafts_v_rels_press_authors_id_idx" ON "payload"."_press_drafts_v_rels" USING btree ("press_authors_id");
  CREATE INDEX "_press_drafts_v_rels_press_tags_id_idx" ON "payload"."_press_drafts_v_rels" USING btree ("press_tags_id");
  CREATE INDEX "_press_drafts_v_rels_press_drafts_id_idx" ON "payload"."_press_drafts_v_rels" USING btree ("press_drafts_id");
  CREATE INDEX "press_authors_avatar_idx" ON "payload"."press_authors" USING btree ("avatar_id");
  CREATE INDEX "press_authors_updated_at_idx" ON "payload"."press_authors" USING btree ("updated_at");
  CREATE INDEX "press_authors_created_at_idx" ON "payload"."press_authors" USING btree ("created_at");
  CREATE INDEX "press_tags_updated_at_idx" ON "payload"."press_tags" USING btree ("updated_at");
  CREATE INDEX "press_tags_created_at_idx" ON "payload"."press_tags" USING btree ("created_at");
  CREATE UNIQUE INDEX "press_shows_slug_idx" ON "payload"."press_shows" USING btree ("slug");
  CREATE INDEX "press_shows_logo_idx" ON "payload"."press_shows" USING btree ("logo_id");
  CREATE INDEX "press_shows_updated_at_idx" ON "payload"."press_shows" USING btree ("updated_at");
  CREATE INDEX "press_shows_created_at_idx" ON "payload"."press_shows" USING btree ("created_at");
  CREATE INDEX "press_shows_rels_order_idx" ON "payload"."press_shows_rels" USING btree ("order");
  CREATE INDEX "press_shows_rels_parent_idx" ON "payload"."press_shows_rels" USING btree ("parent_id");
  CREATE INDEX "press_shows_rels_path_idx" ON "payload"."press_shows_rels" USING btree ("path");
  CREATE INDEX "press_shows_rels_press_authors_id_idx" ON "payload"."press_shows_rels" USING btree ("press_authors_id");
  CREATE INDEX "_press_shows_v_parent_idx" ON "payload"."_press_shows_v" USING btree ("parent_id");
  CREATE INDEX "_press_shows_v_version_version_slug_idx" ON "payload"."_press_shows_v" USING btree ("version_slug");
  CREATE INDEX "_press_shows_v_version_version_logo_idx" ON "payload"."_press_shows_v" USING btree ("version_logo_id");
  CREATE INDEX "_press_shows_v_version_version_updated_at_idx" ON "payload"."_press_shows_v" USING btree ("version_updated_at");
  CREATE INDEX "_press_shows_v_version_version_created_at_idx" ON "payload"."_press_shows_v" USING btree ("version_created_at");
  CREATE INDEX "_press_shows_v_created_at_idx" ON "payload"."_press_shows_v" USING btree ("created_at");
  CREATE INDEX "_press_shows_v_updated_at_idx" ON "payload"."_press_shows_v" USING btree ("updated_at");
  CREATE INDEX "_press_shows_v_rels_order_idx" ON "payload"."_press_shows_v_rels" USING btree ("order");
  CREATE INDEX "_press_shows_v_rels_parent_idx" ON "payload"."_press_shows_v_rels" USING btree ("parent_id");
  CREATE INDEX "_press_shows_v_rels_path_idx" ON "payload"."_press_shows_v_rels" USING btree ("path");
  CREATE INDEX "_press_shows_v_rels_press_authors_id_idx" ON "payload"."_press_shows_v_rels" USING btree ("press_authors_id");
  ALTER TABLE "payload"."press_drafts" ADD CONSTRAINT "press_drafts_podcast_show_id_press_shows_id_fk" FOREIGN KEY ("podcast_show_id") REFERENCES "payload"."press_shows"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts" ADD CONSTRAINT "press_drafts_cover_image_id_media_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_drafts" ADD CONSTRAINT "press_drafts_og_image_id_media_id_fk" FOREIGN KEY ("og_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v" ADD CONSTRAINT "_press_drafts_v_version_podcast_show_id_press_shows_id_fk" FOREIGN KEY ("version_podcast_show_id") REFERENCES "payload"."press_shows"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v" ADD CONSTRAINT "_press_drafts_v_version_cover_image_id_media_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_drafts_v" ADD CONSTRAINT "_press_drafts_v_version_og_image_id_media_id_fk" FOREIGN KEY ("version_og_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "press_drafts_slug_idx" ON "payload"."press_drafts" USING btree ("slug");
  CREATE INDEX "press_drafts_podcast_show_idx" ON "payload"."press_drafts" USING btree ("podcast_show_id");
  CREATE INDEX "press_drafts_cover_image_idx" ON "payload"."press_drafts" USING btree ("cover_image_id");
  CREATE INDEX "press_drafts_og_image_idx" ON "payload"."press_drafts" USING btree ("og_image_id");
  CREATE INDEX "_press_drafts_v_version_version_slug_idx" ON "payload"."_press_drafts_v" USING btree ("version_slug");
  CREATE INDEX "_press_drafts_v_version_version_podcast_show_idx" ON "payload"."_press_drafts_v" USING btree ("version_podcast_show_id");
  CREATE INDEX "_press_drafts_v_version_version_cover_image_idx" ON "payload"."_press_drafts_v" USING btree ("version_cover_image_id");
  CREATE INDEX "_press_drafts_v_version_version_og_image_idx" ON "payload"."_press_drafts_v" USING btree ("version_og_image_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."press_drafts_channels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_drafts_blocks_rich_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_drafts_blocks_code_block" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_drafts_blocks_interactive_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_drafts_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_drafts_v_version_channels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_drafts_v_blocks_rich_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_drafts_v_blocks_code_block" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_drafts_v_blocks_interactive_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_drafts_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_authors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_tags" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_shows" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."press_shows_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_shows_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_press_shows_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payload"."press_drafts_channels" CASCADE;
  DROP TABLE "payload"."press_drafts_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."press_drafts_blocks_code_block" CASCADE;
  DROP TABLE "payload"."press_drafts_blocks_interactive_embed" CASCADE;
  DROP TABLE "payload"."press_drafts_rels" CASCADE;
  DROP TABLE "payload"."_press_drafts_v_version_channels" CASCADE;
  DROP TABLE "payload"."_press_drafts_v_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."_press_drafts_v_blocks_code_block" CASCADE;
  DROP TABLE "payload"."_press_drafts_v_blocks_interactive_embed" CASCADE;
  DROP TABLE "payload"."_press_drafts_v_rels" CASCADE;
  DROP TABLE "payload"."press_authors" CASCADE;
  DROP TABLE "payload"."press_tags" CASCADE;
  DROP TABLE "payload"."press_shows" CASCADE;
  DROP TABLE "payload"."press_shows_rels" CASCADE;
  DROP TABLE "payload"."_press_shows_v" CASCADE;
  DROP TABLE "payload"."_press_shows_v_rels" CASCADE;
  ALTER TABLE "payload"."press_drafts" DROP CONSTRAINT "press_drafts_podcast_show_id_press_shows_id_fk";

  ALTER TABLE "payload"."press_drafts" DROP CONSTRAINT "press_drafts_cover_image_id_media_id_fk";

  ALTER TABLE "payload"."press_drafts" DROP CONSTRAINT "press_drafts_og_image_id_media_id_fk";

  ALTER TABLE "payload"."_press_drafts_v" DROP CONSTRAINT "_press_drafts_v_version_podcast_show_id_press_shows_id_fk";

  ALTER TABLE "payload"."_press_drafts_v" DROP CONSTRAINT "_press_drafts_v_version_cover_image_id_media_id_fk";

  ALTER TABLE "payload"."_press_drafts_v" DROP CONSTRAINT "_press_drafts_v_version_og_image_id_media_id_fk";

  DROP INDEX "payload"."press_drafts_slug_idx";
  DROP INDEX "payload"."press_drafts_podcast_show_idx";
  DROP INDEX "payload"."press_drafts_cover_image_idx";
  DROP INDEX "payload"."press_drafts_og_image_idx";
  DROP INDEX "payload"."_press_drafts_v_version_version_slug_idx";
  DROP INDEX "payload"."_press_drafts_v_version_version_podcast_show_idx";
  DROP INDEX "payload"."_press_drafts_v_version_version_cover_image_idx";
  DROP INDEX "payload"."_press_drafts_v_version_version_og_image_idx";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "featured";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "subtitle";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "generate_slug";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "slug";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "publish_date";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "episode_number";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "podcast_show_id";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "cover_image_id";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "discourse_topic_id";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "html_file";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "markdown_body";
  ALTER TABLE "payload"."press_drafts" DROP COLUMN "og_image_id";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_featured";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_subtitle";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_generate_slug";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_slug";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_publish_date";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_episode_number";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_podcast_show_id";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_cover_image_id";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_discourse_topic_id";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_html_file";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_markdown_body";
  ALTER TABLE "payload"."_press_drafts_v" DROP COLUMN "version_og_image_id";
  DROP TYPE "payload"."enum_press_drafts_channels_channel";
  DROP TYPE "payload"."enum__press_drafts_v_version_channels_channel";`)
}
