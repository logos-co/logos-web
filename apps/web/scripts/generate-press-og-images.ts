import { createHash } from 'node:crypto'
import {
  access,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import satori from 'satori'
import sharp from 'sharp'

import { getPressLibrary } from '@repo/content/loaders'
import type { PressPostRef, PressShow } from '@repo/content/schemas'

import { writeFileAtomic } from '../lib/atomic-write'
import { mapWithConcurrency } from '../lib/concurrency'
import {
  PRESS_OG_HEIGHT,
  PRESS_OG_MANIFEST_FILE,
  PRESS_OG_PUBLIC_DIR,
  PRESS_OG_WIDTH,
  buildPressOgInputs,
  pressOgImagePath,
  pressOgInputsHash,
  pressOgRecordKey,
  pressOgSourceImage,
  type PressOgInputs,
  type PressOgManifest,
  type PressOgRecord,
} from '../lib/press-og-image'
import { pressOgElement } from './press-og/template'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = resolve(root, 'public')
const outputDir = resolve(publicDir, PRESS_OG_PUBLIC_DIR.slice(1))
const fontsDir = resolve(root, 'scripts/press-og/fonts')

interface Job {
  ref: PressPostRef
  record: PressOgRecord
  show?: PressShow
}

const exists = async (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false
  )

const RENDERER_FILES = [
  resolve(root, 'scripts/generate-press-og-images.ts'),
  resolve(root, 'scripts/press-og/template.tsx'),
  resolve(root, 'lib/press-og-image.ts'),
]

const rendererFingerprint = async (fonts: Buffer[]): Promise<string> => {
  const hash = createHash('sha256')
  for (const file of await Promise.all(
    RENDERER_FILES.map((path) => readFile(path))
  ))
    hash.update(file)
  for (const font of fonts) hash.update(font)
  return hash.digest('hex')
}

const loadFonts = async () => {
  const [lora, inter] = await Promise.all([
    readFile(resolve(fontsDir, 'Lora-Regular.ttf')),
    readFile(resolve(fontsDir, 'Inter-Regular.ttf')),
  ])
  return [
    {
      name: 'Lora',
      data: lora,
      weight: 400 as const,
      style: 'normal' as const,
    },
    {
      name: 'Inter',
      data: inter,
      weight: 400 as const,
      style: 'normal' as const,
    },
  ]
}

const readSourceImage = async (
  job: Job
): Promise<{ src: string; bytes: Buffer } | null> => {
  const source = pressOgSourceImage(job.record, job.show)
  if (!source) return null
  const path = resolve(publicDir, source.src.slice(1))
  try {
    return { src: source.src, bytes: await readFile(path) }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    process.stdout.write(
      `Missing ${source.src} for ${pressOgRecordKey(job.ref)}; rendering without an image\n`
    )
    return null
  }
}

const imageDataUri = async (
  inputs: PressOgInputs,
  bytes: Buffer
): Promise<string> => {
  const fit = inputs.contentType === 'article' ? 'cover' : 'inside'
  const jpeg = await sharp(bytes)
    .rotate()
    .resize(PRESS_OG_WIDTH, PRESS_OG_HEIGHT, { fit })
    .flatten({ background: '#000' })
    .jpeg({ quality: 90 })
    .toBuffer()
  return `data:image/jpeg;base64,${jpeg.toString('base64')}`
}

const render = async (
  inputs: PressOgInputs,
  bytes: Buffer | null,
  fonts: Awaited<ReturnType<typeof loadFonts>>
): Promise<Buffer> => {
  const image = bytes ? await imageDataUri(inputs, bytes) : null
  const svg = await satori(pressOgElement(inputs, image), {
    width: PRESS_OG_WIDTH,
    height: PRESS_OG_HEIGHT,
    fonts,
  })
  return sharp(Buffer.from(svg))
    .jpeg({ quality: 75, progressive: true, mozjpeg: true })
    .toBuffer()
}

const writeImage = async (path: string, data: Buffer): Promise<void> => {
  await mkdir(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.tmp`
  await writeFile(temp, data)
  await rename(temp, path)
}

const listJpegs = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, {
    withFileTypes: true,
    recursive: true,
  }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.jpg'))
    .map((entry) => join(entry.parentPath, entry.name))
}

async function main(): Promise<void> {
  const library = await getPressLibrary()
  if (library.articles.length === 0 && library.episodes.length === 0) {
    process.stdout.write('Skipped press OG images: no press records\n')
    return
  }
  const shows = new Map(library.shows.map((show) => [show.slug, show]))
  const jobs: Job[] = [
    ...library.articles.map((record) => ({
      ref: { type: 'article' as const, slug: record.slug },
      record,
    })),
    ...library.episodes.map((record) => ({
      ref: { type: 'episode' as const, show: record.show, slug: record.slug },
      record,
      show: shows.get(record.show),
    })),
  ].filter((job) => !job.record.ogImage)

  const started = performance.now()
  const fonts = await loadFonts()
  const renderer = await rendererFingerprint(fonts.map((font) => font.data))
  let rendered = 0
  const entries = await mapWithConcurrency(jobs, 4, async (job) => {
    const source = await readSourceImage(job)
    const inputs = buildPressOgInputs({
      ref: job.ref,
      record: job.record,
      authors: library.authors,
      image: source && {
        src: source.src,
        sha256: createHash('sha256').update(source.bytes).digest('hex'),
      },
    })
    const hash = pressOgInputsHash(inputs, renderer)
    const src = pressOgImagePath(job.ref, hash)
    const path = resolve(publicDir, src.slice(1))
    if (!(await exists(path))) {
      await writeImage(path, await render(inputs, source?.bytes ?? null, fonts))
      rendered += 1
    }
    return [pressOgRecordKey(job.ref), { src, hash }] as const
  })

  const manifest: PressOgManifest = {
    schemaVersion: 1,
    images: Object.fromEntries(entries),
  }
  const keep = new Set(
    entries.map(([, entry]) => resolve(publicDir, entry.src.slice(1)))
  )
  const stale = (await listJpegs(outputDir)).filter((path) => !keep.has(path))
  await Promise.all(stale.map((path) => rm(path, { force: true })))
  await mkdir(outputDir, { recursive: true })
  await writeFileAtomic(
    resolve(outputDir, PRESS_OG_MANIFEST_FILE),
    `${JSON.stringify(manifest, null, 2)}\n`
  )
  process.stdout.write(
    `Press OG images: ${rendered} rendered, ${jobs.length - rendered} current, ${stale.length} removed in ${((performance.now() - started) / 1000).toFixed(1)}s (${relative(root, outputDir)})\n`
  )
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
