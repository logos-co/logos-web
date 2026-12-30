import { z } from 'zod'

import {
  httpsUrlSchema,
  isoDateTimeSchema,
  languageSchema,
  schemaVersion,
  slugSchema,
} from './common'

export const PRESS_UPLOAD_PREFIX = '/cms/uploads/'

export const pressImageSchema = z.object({
  src: z
    .string()
    .min(1)
    .refine(
      (value) => value.startsWith(PRESS_UPLOAD_PREFIX),
      `image src must start with "${PRESS_UPLOAD_PREFIX}"`
    ),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  caption: z.string().min(1).optional(),
})
export type PressImage = z.infer<typeof pressImageSchema>

const legacyIdSchema = z.number().int().positive()

export const PRESS_POST_SLUG_PATTERN = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/
export const pressPostSlugSchema = z
  .string()
  .min(1)
  .regex(PRESS_POST_SLUG_PATTERN, 'slug must be kebab-case')

export const pressBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('rich-text'), body: z.string() }),
  z.object({
    type: z.literal('code-block'),
    language: z.string().min(1).optional(),
    code: z.string(),
  }),
  z.object({
    type: z.literal('interactive-embed'),
    title: z.string().min(1).optional(),
    fullHtml: z.string().min(1).optional(),
    html: z.string(),
    css: z.string().min(1).optional(),
    js: z.string().min(1).optional(),
    height: z.number().int().positive().optional(),
  }),
])
export type PressBlock = z.infer<typeof pressBlockSchema>

export const pressPostRefSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('article'), slug: pressPostSlugSchema }),
  z.object({
    type: z.literal('episode'),
    show: slugSchema,
    slug: pressPostSlugSchema,
  }),
])
export type PressPostRef = z.infer<typeof pressPostRefSchema>

const uniqueSlugs = (values: readonly string[]) =>
  new Set(values).size === values.length

const pressPostIndexShape = {
  schemaVersion: schemaVersion(1),
  legacyId: legacyIdSchema.optional(),
  slug: pressPostSlugSchema,
  title: z.string().min(1),
  subtitle: z.string().min(1).optional(),
  summary: z.string().optional(),
  publishedAt: isoDateTimeSchema,
  authors: z
    .array(slugSchema)
    .default([])
    .refine(uniqueSlugs, 'Duplicate author slug'),
  tags: z.array(slugSchema).default([]).refine(uniqueSlugs, 'Duplicate tag'),
  coverImage: pressImageSchema.optional(),
  ogImage: pressImageSchema.optional(),
  featured: z.boolean().default(false),
  discourseTopicId: z.number().int().positive().optional(),
  relatedPosts: z.array(pressPostRefSchema).default([]),
  blocks: z.array(pressBlockSchema).default([]),
}

export const pressArticleIndexSchema = z
  .object({
    ...pressPostIndexShape,
    fromWakuBlog: z.literal(true).optional(),
  })
  .strict()
export type PressArticleIndex = z.infer<typeof pressArticleIndexSchema>

export const pressChannelNameSchema = z.enum([
  'Spotify',
  'Youtube',
  'Simplecast',
  'Google_Podcasts',
  'Apple_Podcasts',
])
export type PressChannelName = z.infer<typeof pressChannelNameSchema>

export const pressChannelSchema = z.object({
  name: pressChannelNameSchema,
  url: httpsUrlSchema,
})
export type PressChannel = z.infer<typeof pressChannelSchema>

export const pressEpisodeIndexSchema = z
  .object({
    ...pressPostIndexShape,
    show: slugSchema,
    episodeNumber: z.number().int().nonnegative().optional(),
    channels: z.array(pressChannelSchema).default([]),
    credits: z.string().optional(),
  })
  .strict()
export type PressEpisodeIndex = z.infer<typeof pressEpisodeIndexSchema>

export const pressShowSchema = z
  .object({
    schemaVersion: schemaVersion(1),
    legacyId: legacyIdSchema.optional(),
    slug: slugSchema,
    title: z.string().min(1),
    description: z.string().default(''),
    logo: pressImageSchema.optional(),
    hosts: z
      .array(slugSchema)
      .default([])
      .refine(uniqueSlugs, 'Duplicate host slug'),
  })
  .strict()
export type PressShow = z.infer<typeof pressShowSchema>

export const pressAuthorSchema = z
  .object({
    slug: slugSchema,
    name: z.string().min(1),
    legacyId: legacyIdSchema.optional(),
    avatar: pressImageSchema.optional(),
  })
  .strict()
export type PressAuthor = z.infer<typeof pressAuthorSchema>

export const pressTagSchema = z
  .object({
    slug: slugSchema,
    name: z.string().min(1),
    legacyId: legacyIdSchema.optional(),
  })
  .strict()
export type PressTag = z.infer<typeof pressTagSchema>

const listFileSchema = <T extends z.ZodTypeAny>(item: T) =>
  z
    .object({
      schemaVersion: schemaVersion(1),
      language: languageSchema,
      items: z.array(item).default([]),
    })
    .refine(
      (file) =>
        uniqueSlugs(file.items.map((entry: { slug: string }) => entry.slug)),
      'Duplicate slug'
    )

export const pressAuthorsFileSchema = listFileSchema(pressAuthorSchema)
export type PressAuthorsFile = z.infer<typeof pressAuthorsFileSchema>

export const pressTagsFileSchema = listFileSchema(pressTagSchema)
export type PressTagsFile = z.infer<typeof pressTagsFileSchema>

export const PRESS_CONTENT_DIR = 'content/press'

export const pressArticleDir = (slug: string): string =>
  `${PRESS_CONTENT_DIR}/articles/${slug}`

export const pressEpisodeDir = (show: string, slug: string): string =>
  `${PRESS_CONTENT_DIR}/podcasts/${show}/${slug}`

export const pressShowPath = (slug: string): string =>
  `${PRESS_CONTENT_DIR}/shows/${slug}.json`

export const PRESS_AUTHORS_PATH = `${PRESS_CONTENT_DIR}/authors/en.json`
export const PRESS_TAGS_PATH = `${PRESS_CONTENT_DIR}/tags/en.json`

export const PRESS_POST_FILES = {
  index: 'index.json',
  body: 'body.html',
  transcript: 'transcript.html',
} as const
