import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPressLibrary } from '@repo/content/loaders'
import sharp from 'sharp'

import {
  FALLBACK_PRESS_SNAPSHOT_PATH,
  type PressSnapshot,
} from '../lib/press-snapshot'
import { compareWithSnapshot } from '../lib/press-import/compare'
import { downloadUpload } from '../lib/press-import/strapi'

const WEB_ROOT = process.cwd()
const REPO_ROOT = path.resolve(WEB_ROOT, '../..')
const UPLOAD_DIR = path.join(WEB_ROOT, 'public/cms/uploads')
const CACHE_DIR = path.join(WEB_ROOT, 'node_modules/.cache/press-import')
const UPLOAD_URL =
  /(?:https:\/\/cms-press\.logos\.co\/uploads\/|\/cms\/uploads\/)([^"'\s<>)?#&\\]+)/g

const readUpload = async (url: string): Promise<Buffer | null> => {
  const name = url.slice(url.lastIndexOf('/') + 1)
  if (url.startsWith('/cms/uploads/'))
    return readFile(path.join(UPLOAD_DIR, name)).catch(() => null)
  const cached = path.join(CACHE_DIR, name)
  if (existsSync(cached)) return readFile(cached)
  return downloadUpload(`/uploads/${name}`)
}

const isImage = async (bytes: Buffer) => {
  try {
    return Boolean((await sharp(bytes).metadata()).width)
  } catch {
    return false
  }
}

const listFiles = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
}

const diffAt = (mismatch: {
  post: string
  field: string
  expected: unknown
  actual: unknown
}) => {
  const expected = JSON.stringify(mismatch.expected) ?? 'undefined'
  const actual = JSON.stringify(mismatch.actual) ?? 'undefined'
  let index = 0
  while (index < expected.length && expected[index] === actual[index]) index++
  const from = Math.max(0, index - 80)
  return {
    post: mismatch.post,
    field: mismatch.field,
    expected: expected.slice(from, index + 160),
    actual: actual.slice(from, index + 160),
  }
}

const main = async () => {
  const snapshotPath = process.argv[2] ?? FALLBACK_PRESS_SNAPSHOT_PATH
  const snapshotText = await readFile(snapshotPath, 'utf8')
  const snapshot = JSON.parse(snapshotText) as PressSnapshot
  const library = await getPressLibrary()

  const texts = [
    snapshotText,
    ...(await Promise.all(
      (await listFiles(path.join(REPO_ROOT, 'content/press'))).map((file) =>
        readFile(file, 'utf8')
      )
    )),
  ]
  const urls = new Set(
    texts.flatMap((text) =>
      [...text.matchAll(UPLOAD_URL)].map((match) => match[0])
    )
  )
  const keys = new Map<string, string>()
  const notImages = new Set<string>()
  for (const url of urls) {
    const bytes = await readUpload(url)
    if (!bytes) continue
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
    keys.set(url, hash)
    if (/\.(?:avif|gif|jpe?g|png|webp)$/i.test(url) && !(await isImage(bytes)))
      notImages.add(hash)
  }

  const report = compareWithSnapshot(library, snapshot, (url) => keys.get(url))
  type Image = { url: string; width: number; height: number } | undefined
  const ogNotImage = report.mismatches.filter(
    (mismatch) =>
      mismatch.field === 'ogImage' &&
      mismatch.actual === undefined &&
      notImages.has((mismatch.expected as { url: string }).url)
  )
  const dimensionsFilled = report.mismatches.filter((mismatch) => {
    const expected = mismatch.expected as Image
    const actual = mismatch.actual as Image
    return (
      ['coverImage', 'ogImage', 'showLogo'].includes(mismatch.field) &&
      expected?.width === 0 &&
      expected.height === 0 &&
      JSON.stringify({ ...expected, width: 0, height: 0 }) ===
        JSON.stringify({ ...actual, width: 0, height: 0 })
    )
  })
  const unexplained = report.mismatches.filter(
    (mismatch) =>
      !ogNotImage.includes(mismatch) && !dimensionsFilled.includes(mismatch)
  )
  const byField = (list: typeof report.mismatches) =>
    Object.fromEntries(
      [...new Set(list.map((mismatch) => mismatch.field))].map((field) => [
        field,
        list.filter((mismatch) => mismatch.field === field).length,
      ])
    )
  console.log(
    JSON.stringify(
      {
        compared: report.compared,
        notInSnapshot: report.notInSnapshot,
        notInFiles: report.notInFiles,
        explained: {
          ogImageIsNotAnImageInStrapi: ogNotImage.length,
          imageDimensionsMissingInStrapi: dimensionsFilled.length,
        },
        unexplained: byField(unexplained),
        details: unexplained.slice(0, 20).map(diffAt),
      },
      null,
      2
    )
  )
  if (unexplained.length > 0 || report.notInFiles.length > 0)
    process.exitCode = 1
}

await main()
