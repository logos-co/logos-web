import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import type {
  PressAuthor,
  PressImage,
  PressPostRef,
  PressShow,
} from '@repo/content/schemas'

export const PRESS_OG_WIDTH = 1200
export const PRESS_OG_HEIGHT = 630
export const PRESS_OG_PUBLIC_DIR = '/press-og'
export const PRESS_OG_MANIFEST_FILE = 'manifest.json'

export const PRESS_OG_OUTPUT_DIR = join(
  process.cwd(),
  'public',
  PRESS_OG_PUBLIC_DIR.slice(1)
)
export const PRESS_OG_MANIFEST_PATH = join(
  PRESS_OG_OUTPUT_DIR,
  PRESS_OG_MANIFEST_FILE
)

export type PressOgContentType = 'article' | 'podcast'

export interface PressOgInputs {
  contentType: PressOgContentType
  title: string
  date: string
  authors: string[]
  pagePath: string
  image: { src: string; sha256: string } | null
}

export interface PressOgRecord {
  slug: string
  title: string
  publishedAt: string
  authors: string[]
  coverImage?: PressImage
  ogImage?: PressImage
}

export interface PressOgImage {
  src: string
  alt: string
  width: number
  height: number
}

const manifestEntrySchema = z.object({
  src: z.string().startsWith(`${PRESS_OG_PUBLIC_DIR}/`),
  hash: z.string().min(1),
})

export const pressOgManifestSchema = z.object({
  schemaVersion: z.literal(1),
  images: z.record(z.string(), manifestEntrySchema),
})
export type PressOgManifest = z.infer<typeof pressOgManifestSchema>

export const emptyPressOgManifest = (): PressOgManifest => ({
  schemaVersion: 1,
  images: {},
})

export const pressOgRecordKey = (ref: PressPostRef): string =>
  ref.type === 'article'
    ? `article:${ref.slug}`
    : `episode:${ref.show}/${ref.slug}`

export const pressOgSourceImage = (
  record: PressOgRecord,
  show?: PressShow
): PressImage | undefined => record.coverImage ?? show?.logo

export const buildPressOgInputs = ({
  ref,
  record,
  authors,
  image,
}: {
  ref: PressPostRef
  record: PressOgRecord
  authors: readonly PressAuthor[]
  image: { src: string; sha256: string } | null
}): PressOgInputs => {
  const names = new Map(authors.map((author) => [author.slug, author.name]))
  return {
    contentType: ref.type === 'article' ? 'article' : 'podcast',
    title: record.title,
    date: record.publishedAt,
    authors: record.authors.map((slug) => names.get(slug) ?? slug),
    pagePath:
      ref.type === 'article'
        ? `/article/${record.slug}`
        : `/podcasts/${record.slug}`,
    image,
  }
}

export const pressOgInputsHash = (
  inputs: PressOgInputs,
  renderer: string
): string =>
  createHash('sha256')
    .update(
      JSON.stringify({
        renderer,
        contentType: inputs.contentType,
        title: inputs.title,
        date: inputs.date,
        authors: inputs.authors,
        pagePath: inputs.pagePath,
        image: inputs.image && {
          src: inputs.image.src,
          sha256: inputs.image.sha256,
        },
      })
    )
    .digest('hex')
    .slice(0, 16)

export const pressOgImagePath = (ref: PressPostRef, hash: string): string =>
  ref.type === 'article'
    ? `${PRESS_OG_PUBLIC_DIR}/articles/${ref.slug}-${hash}.jpg`
    : `${PRESS_OG_PUBLIC_DIR}/podcasts/${ref.show}/${ref.slug}-${hash}.jpg`

export const getPressOgImage = (
  ref: PressPostRef,
  record: Pick<PressOgRecord, 'title' | 'ogImage'>,
  manifest: PressOgManifest
): PressOgImage | undefined => {
  if (record.ogImage) {
    const { src, alt, width, height } = record.ogImage
    return { src, alt, width, height }
  }
  const generated = manifest.images[pressOgRecordKey(ref)]
  if (!generated) return undefined
  return {
    src: generated.src,
    alt: record.title,
    width: PRESS_OG_WIDTH,
    height: PRESS_OG_HEIGHT,
  }
}

export const readPressOgManifest = (
  path = PRESS_OG_MANIFEST_PATH
): PressOgManifest => {
  let raw: string
  try {
    raw = readFileSync(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return emptyPressOgManifest()
    throw error
  }
  return pressOgManifestSchema.parse(JSON.parse(raw))
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export const formatPressOgDate = (value: string): string | null => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${day} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

const TITLE_MAX_LENGTH = 66

export const truncatePressOgTitle = (title: string): string =>
  title.length < TITLE_MAX_LENGTH
    ? title
    : `${title.substring(0, TITLE_MAX_LENGTH)}...`
