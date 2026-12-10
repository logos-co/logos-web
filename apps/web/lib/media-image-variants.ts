import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'

import sharp from 'sharp'

import { mapWithConcurrency } from '@/lib/concurrency'
import {
  MEDIA_IMAGE_WIDTHS,
  type MediaImageEntry,
  type MediaImageManifest,
} from '@/lib/media-images'

const WEBP_QUALITY = 78
const DEFAULT_CONCURRENCY = 6
const RESIZABLE_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'tiff'])

export interface BuildMediaImagesOptions {
  paths: ReadonlyArray<string>
  publicDir: string
  cacheDir: string
  outputDir: string
  concurrency?: number
}

export interface BuildMediaImagesResult {
  manifest: MediaImageManifest
  failures: Array<{ path: string; reason: string }>
  skipped: string[]
  cacheHits: number
  cacheMisses: number
}

type ImageOutcome =
  | { kind: 'built'; path: string; entry: MediaImageEntry; cached: boolean }
  | { kind: 'skipped'; path: string; cached: boolean }
  | { kind: 'failed'; path: string; reason: string }

interface SkippedMarker {
  skipped: true
}
type CacheRecord = MediaImageEntry | SkippedMarker

function variantStem(path: string, source: Buffer): string {
  const name = basename(path, extname(path))
  const readable = name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80)
  const hash = createHash('sha1').update(source).digest('hex').slice(0, 8)
  return `${readable}-${hash}`
}

function targetWidths(sourceWidth: number): number[] {
  const widths = MEDIA_IMAGE_WIDTHS.map((width) => Math.min(width, sourceWidth))
  return [...new Set(widths)].sort((a, b) => a - b)
}

async function readCacheRecord(
  stem: string,
  cacheDir: string
): Promise<CacheRecord | null> {
  const metaPath = join(cacheDir, `${stem}.json`)
  if (!existsSync(metaPath)) return null

  const record = JSON.parse(await readFile(metaPath, 'utf8')) as CacheRecord
  if (!('variants' in record)) return record
  const complete = record.variants.every((variant) =>
    existsSync(join(cacheDir, variant.file))
  )
  return complete ? record : null
}

const writeCacheRecord = (
  stem: string,
  cacheDir: string,
  record: CacheRecord
): Promise<void> =>
  writeFile(join(cacheDir, `${stem}.json`), JSON.stringify(record))

async function createVariants(
  source: Buffer,
  stem: string,
  cacheDir: string
): Promise<MediaImageEntry | null> {
  const metadata = await sharp(source).metadata()
  const isAnimated = (metadata.pages ?? 1) > 1
  if (!RESIZABLE_FORMATS.has(metadata.format ?? '') || isAnimated) {
    await writeCacheRecord(stem, cacheDir, { skipped: true })
    return null
  }

  const { width, height } = metadata.autoOrient
  const variants = await Promise.all(
    targetWidths(width).map(async (target) => {
      const file = `${stem}-${target}.webp`
      await sharp(source)
        .rotate()
        .resize({ width: target, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toFile(join(cacheDir, file))
      return { width: target, file }
    })
  )
  const entry: MediaImageEntry = { width, height, variants }
  await writeCacheRecord(stem, cacheDir, entry)
  return entry
}

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

async function buildOne(
  path: string,
  { publicDir, cacheDir, outputDir }: Required<BuildMediaImagesOptions>
): Promise<ImageOutcome> {
  try {
    const source = await readFile(join(publicDir, path))
    const stem = variantStem(path, source)
    const cached = await readCacheRecord(stem, cacheDir)
    if (cached && 'skipped' in cached)
      return { kind: 'skipped', path, cached: true }
    const entry = cached ?? (await createVariants(source, stem, cacheDir))
    if (!entry) return { kind: 'skipped', path, cached: false }

    await Promise.all(
      entry.variants.map((variant) =>
        copyFile(join(cacheDir, variant.file), join(outputDir, variant.file))
      )
    )
    return { kind: 'built', path, entry, cached: cached !== null }
  } catch (error) {
    return { kind: 'failed', path, reason: errorMessage(error) }
  }
}

export async function buildMediaImages({
  paths,
  publicDir,
  cacheDir,
  outputDir,
  concurrency = DEFAULT_CONCURRENCY,
}: BuildMediaImagesOptions): Promise<BuildMediaImagesResult> {
  await rm(outputDir, { recursive: true, force: true })
  await Promise.all([
    mkdir(outputDir, { recursive: true }),
    mkdir(cacheDir, { recursive: true }),
  ])

  const outcomes = await mapWithConcurrency(paths, concurrency, (path) =>
    buildOne(path, { paths, publicDir, cacheDir, outputDir, concurrency })
  )
  const hits = outcomes.filter(
    (outcome) => outcome.kind !== 'failed' && outcome.cached
  ).length

  return {
    cacheHits: hits,
    cacheMisses: outcomes.length - hits,
    manifest: Object.fromEntries(
      outcomes.flatMap((outcome) =>
        outcome.kind === 'built' ? [[outcome.path, outcome.entry]] : []
      )
    ),
    failures: outcomes.flatMap((outcome) =>
      outcome.kind === 'failed'
        ? [{ path: outcome.path, reason: outcome.reason }]
        : []
    ),
    skipped: outcomes.flatMap((outcome) =>
      outcome.kind === 'skipped' ? [outcome.path] : []
    ),
  }
}
