import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_press_articles_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__press_articles_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum_press_episodes_channels_name" AS ENUM('Spotify', 'Youtube', 'Simplecast', 'Google_Podcasts', 'Apple_Podcasts');
  CREATE TYPE "payload"."enum_press_episodes_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__press_episodes_v_version_channels_name" AS ENUM('Spotify', 'Youtube', 'Simplecast', 'Google_Podcasts', 'Apple_Podcasts');
  CREATE TYPE "payload"."enum__press_episodes_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum_press_shows_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__press_shows_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "payload"."press_articles_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."press_articles_blocks_code_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"language" varchar,
  	"code" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."press_articles_blocks_interactive_embed" (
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
  
  CREATE TABLE "payload"."press_articles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"subtitle" varchar,
  	"slug" varchar,
  	"published_at" timestamp(3) with time zone,
  	"featured" boolean DEFAULT false,
  	"cover_image_id" integer,
  	"summary" jsonb,
  	"body" jsonb,
  	"discourse_topic_id" numeric,
  	"og_image_id" integer,
  	"legacy_id" numeric,
  	"press_html_sources" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_press_articles_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."press_articles_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"press_authors_id" integer,
  	"press_tags_id" integer,
  	"press_articles_id" integer,
  	"press_episodes_id" integer
  );
  
  CREATE TABLE "payload"."_press_articles_v_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_press_articles_v_blocks_code_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"language" varchar,
  	"code" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_press_articles_v_blocks_interactive_embed" (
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
  
  CREATE TABLE "payload"."_press_articles_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_subtitle" varchar,
  	"version_slug" varchar,
  	"version_published_at" timestamp(3) with time zone,
  	"version_featured" boolean DEFAULT false,
  	"version_cover_image_id" integer,
  	"version_summary" jsonb,
  	"version_body" jsonb,
  	"version_discourse_topic_id" numeric,
  	"version_og_image_id" integer,
  	"version_legacy_id" numeric,
  	"version_press_html_sources" jsonb,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__press_articles_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "payload"."_press_articles_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"press_authors_id" integer,
  	"press_tags_id" integer,
  	"press_articles_id" integer,
  	"press_episodes_id" integer
  );
  
  CREATE TABLE "payload"."press_episodes_channels" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" "payload"."enum_press_episodes_channels_name",
  	"url" varchar
  );
  
  CREATE TABLE "payload"."press_episodes_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."press_episodes_blocks_code_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"language" varchar,
  	"code" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."press_episodes_blocks_interactive_embed" (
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
  
  CREATE TABLE "payload"."press_episodes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"subtitle" varchar,
  	"slug" varchar,
  	"published_at" timestamp(3) with time zone,
  	"show_id" integer,
  	"episode_number" numeric,
  	"featured" boolean DEFAULT false,
  	"cover_image_id" integer,
  	"summary" jsonb,
  	"body" jsonb,
  	"credits" jsonb,
  	"transcript" jsonb,
  	"discourse_topic_id" numeric,
  	"og_image_id" integer,
  	"legacy_id" numeric,
  	"press_html_sources" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_press_episodes_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."press_episodes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"press_authors_id" integer,
  	"press_tags_id" integer,
  	"press_articles_id" integer,
  	"press_episodes_id" integer
  );
  
  CREATE TABLE "payload"."_press_episodes_v_version_channels" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" "payload"."enum__press_episodes_v_version_channels_name",
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_press_episodes_v_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_press_episodes_v_blocks_code_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"language" varchar,
  	"code" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_press_episodes_v_blocks_interactive_embed" (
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
  
  CREATE TABLE "payload"."_press_episodes_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_subtitle" varchar,
  	"version_slug" varchar,
  	"version_published_at" timestamp(3) with time zone,
  	"version_show_id" integer,
  	"version_episode_number" numeric,
  	"version_featured" boolean DEFAULT false,
  	"version_cover_image_id" integer,
  	"version_summary" jsonb,
  	"version_body" jsonb,
  	"version_credits" jsonb,
  	"version_transcript" jsonb,
  	"version_discourse_topic_id" numeric,
  	"version_og_image_id" integer,
  	"version_legacy_id" numeric,
  	"version_press_html_sources" jsonb,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__press_episodes_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "payload"."_press_episodes_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"press_authors_id" integer,
  	"press_tags_id" integer,
  	"press_articles_id" integer,
  	"press_episodes_id" integer
  );
  
  CREATE TABLE "payload"."press_shows" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"logo_id" integer,
  	"description" jsonb,
  	"legacy_id" numeric,
  	"press_html_sources" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_press_shows_status" DEFAULT 'draft'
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
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_logo_id" integer,
  	"version_description" jsonb,
  	"version_legacy_id" numeric,
  	"version_press_html_sources" jsonb,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__press_shows_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "payload"."_press_shows_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"press_authors_id" integer
  );
  
  CREATE TABLE "payload"."press_authors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"avatar_id" integer,
  	"legacy_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."press_tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"legacy_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload"."press_articles_blocks_rich_text" ADD CONSTRAINT "press_articles_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_blocks_code_block" ADD CONSTRAINT "press_articles_blocks_code_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_blocks_interactive_embed" ADD CONSTRAINT "press_articles_blocks_interactive_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles" ADD CONSTRAINT "press_articles_cover_image_id_media_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_articles" ADD CONSTRAINT "press_articles_og_image_id_media_id_fk" FOREIGN KEY ("og_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_rels" ADD CONSTRAINT "press_articles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_rels" ADD CONSTRAINT "press_articles_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_rels" ADD CONSTRAINT "press_articles_rels_press_tags_fk" FOREIGN KEY ("press_tags_id") REFERENCES "payload"."press_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_rels" ADD CONSTRAINT "press_articles_rels_press_articles_fk" FOREIGN KEY ("press_articles_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_articles_rels" ADD CONSTRAINT "press_articles_rels_press_episodes_fk" FOREIGN KEY ("press_episodes_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_blocks_rich_text" ADD CONSTRAINT "_press_articles_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_blocks_code_block" ADD CONSTRAINT "_press_articles_v_blocks_code_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_blocks_interactive_embed" ADD CONSTRAINT "_press_articles_v_blocks_interactive_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v" ADD CONSTRAINT "_press_articles_v_parent_id_press_articles_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v" ADD CONSTRAINT "_press_articles_v_version_cover_image_id_media_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v" ADD CONSTRAINT "_press_articles_v_version_og_image_id_media_id_fk" FOREIGN KEY ("version_og_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_rels" ADD CONSTRAINT "_press_articles_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_press_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_rels" ADD CONSTRAINT "_press_articles_v_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_rels" ADD CONSTRAINT "_press_articles_v_rels_press_tags_fk" FOREIGN KEY ("press_tags_id") REFERENCES "payload"."press_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_rels" ADD CONSTRAINT "_press_articles_v_rels_press_articles_fk" FOREIGN KEY ("press_articles_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_articles_v_rels" ADD CONSTRAINT "_press_articles_v_rels_press_episodes_fk" FOREIGN KEY ("press_episodes_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_channels" ADD CONSTRAINT "press_episodes_channels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_blocks_rich_text" ADD CONSTRAINT "press_episodes_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_blocks_code_block" ADD CONSTRAINT "press_episodes_blocks_code_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_blocks_interactive_embed" ADD CONSTRAINT "press_episodes_blocks_interactive_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes" ADD CONSTRAINT "press_episodes_show_id_press_shows_id_fk" FOREIGN KEY ("show_id") REFERENCES "payload"."press_shows"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes" ADD CONSTRAINT "press_episodes_cover_image_id_media_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes" ADD CONSTRAINT "press_episodes_og_image_id_media_id_fk" FOREIGN KEY ("og_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_rels" ADD CONSTRAINT "press_episodes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_rels" ADD CONSTRAINT "press_episodes_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_rels" ADD CONSTRAINT "press_episodes_rels_press_tags_fk" FOREIGN KEY ("press_tags_id") REFERENCES "payload"."press_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_rels" ADD CONSTRAINT "press_episodes_rels_press_articles_fk" FOREIGN KEY ("press_articles_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_episodes_rels" ADD CONSTRAINT "press_episodes_rels_press_episodes_fk" FOREIGN KEY ("press_episodes_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_version_channels" ADD CONSTRAINT "_press_episodes_v_version_channels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_episodes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_blocks_rich_text" ADD CONSTRAINT "_press_episodes_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_episodes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_blocks_code_block" ADD CONSTRAINT "_press_episodes_v_blocks_code_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_episodes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_blocks_interactive_embed" ADD CONSTRAINT "_press_episodes_v_blocks_interactive_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_press_episodes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v" ADD CONSTRAINT "_press_episodes_v_parent_id_press_episodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_episodes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v" ADD CONSTRAINT "_press_episodes_v_version_show_id_press_shows_id_fk" FOREIGN KEY ("version_show_id") REFERENCES "payload"."press_shows"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v" ADD CONSTRAINT "_press_episodes_v_version_cover_image_id_media_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v" ADD CONSTRAINT "_press_episodes_v_version_og_image_id_media_id_fk" FOREIGN KEY ("version_og_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_rels" ADD CONSTRAINT "_press_episodes_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_press_episodes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_rels" ADD CONSTRAINT "_press_episodes_v_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_rels" ADD CONSTRAINT "_press_episodes_v_rels_press_tags_fk" FOREIGN KEY ("press_tags_id") REFERENCES "payload"."press_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_rels" ADD CONSTRAINT "_press_episodes_v_rels_press_articles_fk" FOREIGN KEY ("press_articles_id") REFERENCES "payload"."press_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_episodes_v_rels" ADD CONSTRAINT "_press_episodes_v_rels_press_episodes_fk" FOREIGN KEY ("press_episodes_id") REFERENCES "payload"."press_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_shows" ADD CONSTRAINT "press_shows_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."press_shows_rels" ADD CONSTRAINT "press_shows_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_shows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_shows_rels" ADD CONSTRAINT "press_shows_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v" ADD CONSTRAINT "_press_shows_v_parent_id_press_shows_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."press_shows"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v" ADD CONSTRAINT "_press_shows_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v_rels" ADD CONSTRAINT "_press_shows_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_press_shows_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_press_shows_v_rels" ADD CONSTRAINT "_press_shows_v_rels_press_authors_fk" FOREIGN KEY ("press_authors_id") REFERENCES "payload"."press_authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."press_authors" ADD CONSTRAINT "press_authors_avatar_id_media_id_fk" FOREIGN KEY ("avatar_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "press_articles_blocks_rich_text_order_idx" ON "payload"."press_articles_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "press_articles_blocks_rich_text_parent_id_idx" ON "payload"."press_articles_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "press_articles_blocks_rich_text_path_idx" ON "payload"."press_articles_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "press_articles_blocks_code_block_order_idx" ON "payload"."press_articles_blocks_code_block" USING btree ("_order");
  CREATE INDEX "press_articles_blocks_code_block_parent_id_idx" ON "payload"."press_articles_blocks_code_block" USING btree ("_parent_id");
  CREATE INDEX "press_articles_blocks_code_block_path_idx" ON "payload"."press_articles_blocks_code_block" USING btree ("_path");
  CREATE INDEX "press_articles_blocks_interactive_embed_order_idx" ON "payload"."press_articles_blocks_interactive_embed" USING btree ("_order");
  CREATE INDEX "press_articles_blocks_interactive_embed_parent_id_idx" ON "payload"."press_articles_blocks_interactive_embed" USING btree ("_parent_id");
  CREATE INDEX "press_articles_blocks_interactive_embed_path_idx" ON "payload"."press_articles_blocks_interactive_embed" USING btree ("_path");
  CREATE UNIQUE INDEX "press_articles_slug_idx" ON "payload"."press_articles" USING btree ("slug");
  CREATE INDEX "press_articles_cover_image_idx" ON "payload"."press_articles" USING btree ("cover_image_id");
  CREATE INDEX "press_articles_og_image_idx" ON "payload"."press_articles" USING btree ("og_image_id");
  CREATE INDEX "press_articles_updated_at_idx" ON "payload"."press_articles" USING btree ("updated_at");
  CREATE INDEX "press_articles_created_at_idx" ON "payload"."press_articles" USING btree ("created_at");
  CREATE INDEX "press_articles__status_idx" ON "payload"."press_articles" USING btree ("_status");
  CREATE INDEX "press_articles_rels_order_idx" ON "payload"."press_articles_rels" USING btree ("order");
  CREATE INDEX "press_articles_rels_parent_idx" ON "payload"."press_articles_rels" USING btree ("parent_id");
  CREATE INDEX "press_articles_rels_path_idx" ON "payload"."press_articles_rels" USING btree ("path");
  CREATE INDEX "press_articles_rels_press_authors_id_idx" ON "payload"."press_articles_rels" USING btree ("press_authors_id");
  CREATE INDEX "press_articles_rels_press_tags_id_idx" ON "payload"."press_articles_rels" USING btree ("press_tags_id");
  CREATE INDEX "press_articles_rels_press_articles_id_idx" ON "payload"."press_articles_rels" USING btree ("press_articles_id");
  CREATE INDEX "press_articles_rels_press_episodes_id_idx" ON "payload"."press_articles_rels" USING btree ("press_episodes_id");
  CREATE INDEX "_press_articles_v_blocks_rich_text_order_idx" ON "payload"."_press_articles_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_press_articles_v_blocks_rich_text_parent_id_idx" ON "payload"."_press_articles_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_press_articles_v_blocks_rich_text_path_idx" ON "payload"."_press_articles_v_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "_press_articles_v_blocks_code_block_order_idx" ON "payload"."_press_articles_v_blocks_code_block" USING btree ("_order");
  CREATE INDEX "_press_articles_v_blocks_code_block_parent_id_idx" ON "payload"."_press_articles_v_blocks_code_block" USING btree ("_parent_id");
  CREATE INDEX "_press_articles_v_blocks_code_block_path_idx" ON "payload"."_press_articles_v_blocks_code_block" USING btree ("_path");
  CREATE INDEX "_press_articles_v_blocks_interactive_embed_order_idx" ON "payload"."_press_articles_v_blocks_interactive_embed" USING btree ("_order");
  CREATE INDEX "_press_articles_v_blocks_interactive_embed_parent_id_idx" ON "payload"."_press_articles_v_blocks_interactive_embed" USING btree ("_parent_id");
  CREATE INDEX "_press_articles_v_blocks_interactive_embed_path_idx" ON "payload"."_press_articles_v_blocks_interactive_embed" USING btree ("_path");
  CREATE INDEX "_press_articles_v_parent_idx" ON "payload"."_press_articles_v" USING btree ("parent_id");
  CREATE INDEX "_press_articles_v_version_version_slug_idx" ON "payload"."_press_articles_v" USING btree ("version_slug");
  CREATE INDEX "_press_articles_v_version_version_cover_image_idx" ON "payload"."_press_articles_v" USING btree ("version_cover_image_id");
  CREATE INDEX "_press_articles_v_version_version_og_image_idx" ON "payload"."_press_articles_v" USING btree ("version_og_image_id");
  CREATE INDEX "_press_articles_v_version_version_updated_at_idx" ON "payload"."_press_articles_v" USING btree ("version_updated_at");
  CREATE INDEX "_press_articles_v_version_version_created_at_idx" ON "payload"."_press_articles_v" USING btree ("version_created_at");
  CREATE INDEX "_press_articles_v_version_version__status_idx" ON "payload"."_press_articles_v" USING btree ("version__status");
  CREATE INDEX "_press_articles_v_created_at_idx" ON "payload"."_press_articles_v" USING btree ("created_at");
  CREATE INDEX "_press_articles_v_updated_at_idx" ON "payload"."_press_articles_v" USING btree ("updated_at");
  CREATE INDEX "_press_articles_v_latest_idx" ON "payload"."_press_articles_v" USING btree ("latest");
  CREATE INDEX "_press_articles_v_rels_order_idx" ON "payload"."_press_articles_v_rels" USING btree ("order");
  CREATE INDEX "_press_articles_v_rels_parent_idx" ON "payload"."_press_articles_v_rels" USING btree ("parent_id");
  CREATE INDEX "_press_articles_v_rels_path_idx" ON "payload"."_press_articles_v_rels" USING btree ("path");
  CREATE INDEX "_press_articles_v_rels_press_authors_id_idx" ON "payload"."_press_articles_v_rels" USING btree ("press_authors_id");
  CREATE INDEX "_press_articles_v_rels_press_tags_id_idx" ON "payload"."_press_articles_v_rels" USING btree ("press_tags_id");
  CREATE INDEX "_press_articles_v_rels_press_articles_id_idx" ON "payload"."_press_articles_v_rels" USING btree ("press_articles_id");
  CREATE INDEX "_press_articles_v_rels_press_episodes_id_idx" ON "payload"."_press_articles_v_rels" USING btree ("press_episodes_id");
  CREATE INDEX "press_episodes_channels_order_idx" ON "payload"."press_episodes_channels" USING btree ("_order");
  CREATE INDEX "press_episodes_channels_parent_id_idx" ON "payload"."press_episodes_channels" USING btree ("_parent_id");
  CREATE INDEX "press_episodes_blocks_rich_text_order_idx" ON "payload"."press_episodes_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "press_episodes_blocks_rich_text_parent_id_idx" ON "payload"."press_episodes_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "press_episodes_blocks_rich_text_path_idx" ON "payload"."press_episodes_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "press_episodes_blocks_code_block_order_idx" ON "payload"."press_episodes_blocks_code_block" USING btree ("_order");
  CREATE INDEX "press_episodes_blocks_code_block_parent_id_idx" ON "payload"."press_episodes_blocks_code_block" USING btree ("_parent_id");
  CREATE INDEX "press_episodes_blocks_code_block_path_idx" ON "payload"."press_episodes_blocks_code_block" USING btree ("_path");
  CREATE INDEX "press_episodes_blocks_interactive_embed_order_idx" ON "payload"."press_episodes_blocks_interactive_embed" USING btree ("_order");
  CREATE INDEX "press_episodes_blocks_interactive_embed_parent_id_idx" ON "payload"."press_episodes_blocks_interactive_embed" USING btree ("_parent_id");
  CREATE INDEX "press_episodes_blocks_interactive_embed_path_idx" ON "payload"."press_episodes_blocks_interactive_embed" USING btree ("_path");
  CREATE UNIQUE INDEX "press_episodes_slug_idx" ON "payload"."press_episodes" USING btree ("slug");
  CREATE INDEX "press_episodes_show_idx" ON "payload"."press_episodes" USING btree ("show_id");
  CREATE INDEX "press_episodes_cover_image_idx" ON "payload"."press_episodes" USING btree ("cover_image_id");
  CREATE INDEX "press_episodes_og_image_idx" ON "payload"."press_episodes" USING btree ("og_image_id");
  CREATE INDEX "press_episodes_updated_at_idx" ON "payload"."press_episodes" USING btree ("updated_at");
  CREATE INDEX "press_episodes_created_at_idx" ON "payload"."press_episodes" USING btree ("created_at");
  CREATE INDEX "press_episodes__status_idx" ON "payload"."press_episodes" USING btree ("_status");
  CREATE INDEX "press_episodes_rels_order_idx" ON "payload"."press_episodes_rels" USING btree ("order");
  CREATE INDEX "press_episodes_rels_parent_idx" ON "payload"."press_episodes_rels" USING btree ("parent_id");
  CREATE INDEX "press_episodes_rels_path_idx" ON "payload"."press_episodes_rels" USING btree ("path");
  CREATE INDEX "press_episodes_rels_press_authors_id_idx" ON "payload"."press_episodes_rels" USING btree ("press_authors_id");
  CREATE INDEX "press_episodes_rels_press_tags_id_idx" ON "payload"."press_episodes_rels" USING btree ("press_tags_id");
  CREATE INDEX "press_episodes_rels_press_articles_id_idx" ON "payload"."press_episodes_rels" USING btree ("press_articles_id");
  CREATE INDEX "press_episodes_rels_press_episodes_id_idx" ON "payload"."press_episodes_rels" USING btree ("press_episodes_id");
  CREATE INDEX "_press_episodes_v_version_channels_order_idx" ON "payload"."_press_episodes_v_version_channels" USING btree ("_order");
  CREATE INDEX "_press_episodes_v_version_channels_parent_id_idx" ON "payload"."_press_episodes_v_version_channels" USING btree ("_parent_id");
  CREATE INDEX "_press_episodes_v_blocks_rich_text_order_idx" ON "payload"."_press_episodes_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_press_episodes_v_blocks_rich_text_parent_id_idx" ON "payload"."_press_episodes_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_press_episodes_v_blocks_rich_text_path_idx" ON "payload"."_press_episodes_v_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "_press_episodes_v_blocks_code_block_order_idx" ON "payload"."_press_episodes_v_blocks_code_block" USING btree ("_order");
  CREATE INDEX "_press_episodes_v_blocks_code_block_parent_id_idx" ON "payload"."_press_episodes_v_blocks_code_block" USING btree ("_parent_id");
  CREATE INDEX "_press_episodes_v_blocks_code_block_path_idx" ON "payload"."_press_episodes_v_blocks_code_block" USING btree ("_path");
  CREATE INDEX "_press_episodes_v_blocks_interactive_embed_order_idx" ON "payload"."_press_episodes_v_blocks_interactive_embed" USING btree ("_order");
  CREATE INDEX "_press_episodes_v_blocks_interactive_embed_parent_id_idx" ON "payload"."_press_episodes_v_blocks_interactive_embed" USING btree ("_parent_id");
  CREATE INDEX "_press_episodes_v_blocks_interactive_embed_path_idx" ON "payload"."_press_episodes_v_blocks_interactive_embed" USING btree ("_path");
  CREATE INDEX "_press_episodes_v_parent_idx" ON "payload"."_press_episodes_v" USING btree ("parent_id");
  CREATE INDEX "_press_episodes_v_version_version_slug_idx" ON "payload"."_press_episodes_v" USING btree ("version_slug");
  CREATE INDEX "_press_episodes_v_version_version_show_idx" ON "payload"."_press_episodes_v" USING btree ("version_show_id");
  CREATE INDEX "_press_episodes_v_version_version_cover_image_idx" ON "payload"."_press_episodes_v" USING btree ("version_cover_image_id");
  CREATE INDEX "_press_episodes_v_version_version_og_image_idx" ON "payload"."_press_episodes_v" USING btree ("version_og_image_id");
  CREATE INDEX "_press_episodes_v_version_version_updated_at_idx" ON "payload"."_press_episodes_v" USING btree ("version_updated_at");
  CREATE INDEX "_press_episodes_v_version_version_created_at_idx" ON "payload"."_press_episodes_v" USING btree ("version_created_at");
  CREATE INDEX "_press_episodes_v_version_version__status_idx" ON "payload"."_press_episodes_v" USING btree ("version__status");
  CREATE INDEX "_press_episodes_v_created_at_idx" ON "payload"."_press_episodes_v" USING btree ("created_at");
  CREATE INDEX "_press_episodes_v_updated_at_idx" ON "payload"."_press_episodes_v" USING btree ("updated_at");
  CREATE INDEX "_press_episodes_v_latest_idx" ON "payload"."_press_episodes_v" USING btree ("latest");
  CREATE INDEX "_press_episodes_v_rels_order_idx" ON "payload"."_press_episodes_v_rels" USING btree ("order");
  CREATE INDEX "_press_episodes_v_rels_parent_idx" ON "payload"."_press_episodes_v_rels" USING btree ("parent_id");
  CREATE INDEX "_press_episodes_v_rels_path_idx" ON "payload"."_press_episodes_v_rels" USING btree ("path");
  CREATE INDEX "_press_episodes_v_rels_press_authors_id_idx" ON "payload"."_press_episodes_v_rels" USING btree ("press_authors_id");
  CREATE INDEX "_press_episodes_v_rels_press_tags_id_idx" ON "payload"."_press_episodes_v_rels" USING btree ("press_tags_id");
  CREATE INDEX "_press_episodes_v_rels_press_articles_id_idx" ON "payload"."_press_episodes_v_rels" USING btree ("press_articles_id");
  CREATE INDEX "_press_episodes_v_rels_press_episodes_id_idx" ON "payload"."_press_episodes_v_rels" USING btree ("press_episodes_id");
  CREATE UNIQUE INDEX "press_shows_slug_idx" ON "payload"."press_shows" USING btree ("slug");
  CREATE INDEX "press_shows_logo_idx" ON "payload"."press_shows" USING btree ("logo_id");
  CREATE INDEX "press_shows_updated_at_idx" ON "payload"."press_shows" USING btree ("updated_at");
  CREATE INDEX "press_shows_created_at_idx" ON "payload"."press_shows" USING btree ("created_at");
  CREATE INDEX "press_shows__status_idx" ON "payload"."press_shows" USING btree ("_status");
  CREATE INDEX "press_shows_rels_order_idx" ON "payload"."press_shows_rels" USING btree ("order");
  CREATE INDEX "press_shows_rels_parent_idx" ON "payload"."press_shows_rels" USING btree ("parent_id");
  CREATE INDEX "press_shows_rels_path_idx" ON "payload"."press_shows_rels" USING btree ("path");
  CREATE INDEX "press_shows_rels_press_authors_id_idx" ON "payload"."press_shows_rels" USING btree ("press_authors_id");
  CREATE INDEX "_press_shows_v_parent_idx" ON "payload"."_press_shows_v" USING btree ("parent_id");
  CREATE INDEX "_press_shows_v_version_version_slug_idx" ON "payload"."_press_shows_v" USING btree ("version_slug");
  CREATE INDEX "_press_shows_v_version_version_logo_idx" ON "payload"."_press_shows_v" USING btree ("version_logo_id");
  CREATE INDEX "_press_shows_v_version_version_updated_at_idx" ON "payload"."_press_shows_v" USING btree ("version_updated_at");
  CREATE INDEX "_press_shows_v_version_version_created_at_idx" ON "payload"."_press_shows_v" USING btree ("version_created_at");
  CREATE INDEX "_press_shows_v_version_version__status_idx" ON "payload"."_press_shows_v" USING btree ("version__status");
  CREATE INDEX "_press_shows_v_created_at_idx" ON "payload"."_press_shows_v" USING btree ("created_at");
  CREATE INDEX "_press_shows_v_updated_at_idx" ON "payload"."_press_shows_v" USING btree ("updated_at");
  CREATE INDEX "_press_shows_v_latest_idx" ON "payload"."_press_shows_v" USING btree ("latest");
  CREATE INDEX "_press_shows_v_rels_order_idx" ON "payload"."_press_shows_v_rels" USING btree ("order");
  CREATE INDEX "_press_shows_v_rels_parent_idx" ON "payload"."_press_shows_v_rels" USING btree ("parent_id");
  CREATE INDEX "_press_shows_v_rels_path_idx" ON "payload"."_press_shows_v_rels" USING btree ("path");
  CREATE INDEX "_press_shows_v_rels_press_authors_id_idx" ON "payload"."_press_shows_v_rels" USING btree ("press_authors_id");
  CREATE UNIQUE INDEX "press_authors_slug_idx" ON "payload"."press_authors" USING btree ("slug");
  CREATE INDEX "press_authors_avatar_idx" ON "payload"."press_authors" USING btree ("avatar_id");
  CREATE INDEX "press_authors_updated_at_idx" ON "payload"."press_authors" USING btree ("updated_at");
  CREATE INDEX "press_authors_created_at_idx" ON "payload"."press_authors" USING btree ("created_at");
  CREATE UNIQUE INDEX "press_tags_slug_idx" ON "payload"."press_tags" USING btree ("slug");
  CREATE INDEX "press_tags_updated_at_idx" ON "payload"."press_tags" USING btree ("updated_at");
  CREATE INDEX "press_tags_created_at_idx" ON "payload"."press_tags" USING btree ("created_at");`)
}

export async function down({
  db,
  payload,
  req,
}: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."press_articles_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."press_articles_blocks_code_block" CASCADE;
  DROP TABLE "payload"."press_articles_blocks_interactive_embed" CASCADE;
  DROP TABLE "payload"."press_articles" CASCADE;
  DROP TABLE "payload"."press_articles_rels" CASCADE;
  DROP TABLE "payload"."_press_articles_v_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."_press_articles_v_blocks_code_block" CASCADE;
  DROP TABLE "payload"."_press_articles_v_blocks_interactive_embed" CASCADE;
  DROP TABLE "payload"."_press_articles_v" CASCADE;
  DROP TABLE "payload"."_press_articles_v_rels" CASCADE;
  DROP TABLE "payload"."press_episodes_channels" CASCADE;
  DROP TABLE "payload"."press_episodes_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."press_episodes_blocks_code_block" CASCADE;
  DROP TABLE "payload"."press_episodes_blocks_interactive_embed" CASCADE;
  DROP TABLE "payload"."press_episodes" CASCADE;
  DROP TABLE "payload"."press_episodes_rels" CASCADE;
  DROP TABLE "payload"."_press_episodes_v_version_channels" CASCADE;
  DROP TABLE "payload"."_press_episodes_v_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."_press_episodes_v_blocks_code_block" CASCADE;
  DROP TABLE "payload"."_press_episodes_v_blocks_interactive_embed" CASCADE;
  DROP TABLE "payload"."_press_episodes_v" CASCADE;
  DROP TABLE "payload"."_press_episodes_v_rels" CASCADE;
  DROP TABLE "payload"."press_shows" CASCADE;
  DROP TABLE "payload"."press_shows_rels" CASCADE;
  DROP TABLE "payload"."_press_shows_v" CASCADE;
  DROP TABLE "payload"."_press_shows_v_rels" CASCADE;
  DROP TABLE "payload"."press_authors" CASCADE;
  DROP TABLE "payload"."press_tags" CASCADE;
  DROP TYPE "payload"."enum_press_articles_status";
  DROP TYPE "payload"."enum__press_articles_v_version_status";
  DROP TYPE "payload"."enum_press_episodes_channels_name";
  DROP TYPE "payload"."enum_press_episodes_status";
  DROP TYPE "payload"."enum__press_episodes_v_version_channels_name";
  DROP TYPE "payload"."enum__press_episodes_v_version_status";
  DROP TYPE "payload"."enum_press_shows_status";
  DROP TYPE "payload"."enum__press_shows_v_version_status";`)
}
