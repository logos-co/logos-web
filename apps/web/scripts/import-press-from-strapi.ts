import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import { downloadUpload, fetchStrapiArchive } from '../lib/press-import/strapi'
import {
  collectUploadPaths,
  strapiToPress,
  type LocalUpload,
} from '../lib/press-import/strapi-to-press'

const WEB_ROOT = process.cwd()
const REPO_ROOT = path.resolve(WEB_ROOT, '../..')
const PRESS_DIR = path.join(REPO_ROOT, 'content/press')
const UPLOAD_DIR = path.join(WEB_ROOT, 'public/cms/uploads')
const CACHE_DIR = path.join(WEB_ROOT, 'node_modules/.cache/press-import')
const STRAPI_NAME = /_[0-9a-f]{10}\.[A-Za-z0-9]+$/
const RASTER = /\.(?:avif|gif|jpe?g|png|webp)$/i

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex')

const cachedUpload = async (strapiPath: string): Promise<Buffer | null> => {
  const file = path.join(CACHE_DIR, path.basename(strapiPath))
  if (existsSync(file)) return readFile(file)
  const data = await downloadUpload(strapiPath)
  if (data) await writeFile(file, data)
  return data
}

const isImage = async (bytes: Buffer): Promise<boolean> => {
  try {
    const { width, height } = await sharp(bytes).metadata()
    return Boolean(width && height)
  } catch {
    return false
  }
}

const listFiles = async (dir: string): Promise<string[]> => {
  if (!existsSync(dir)) return []
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
}

const main = async () => {
  const apiKey = process.env.PRESS_IMPORT_STRAPI_API_KEY
  if (!apiKey)
    throw new Error(
      'PRESS_IMPORT_STRAPI_API_KEY is not set (apps/web/.env.local)'
    )

  const { archive, drafts } = await fetchStrapiArchive(apiKey)
  await mkdir(CACHE_DIR, { recursive: true })
  await mkdir(UPLOAD_DIR, { recursive: true })

  const paths = collectUploadPaths(archive)
  const byHash = new Map<string, string[]>()
  const data = new Map<string, Buffer>()
  const missing: string[] = []
  const notImages: string[] = []
  for (const strapiPath of paths) {
    const bytes = await cachedUpload(strapiPath)
    if (!bytes) {
      missing.push(strapiPath)
      continue
    }
    if (RASTER.test(strapiPath) && !(await isImage(bytes))) {
      notImages.push(strapiPath)
      continue
    }
    data.set(strapiPath, bytes)
    const hash = sha256(bytes)
    byHash.set(hash, [...(byHash.get(hash) ?? []), strapiPath])
  }

  const uploads = new Map<string, LocalUpload>()
  const kept = new Set<string>()
  const duplicates: string[] = []
  for (const group of byHash.values()) {
    const [canonical, ...rest] = [...group].sort()
    const name = path.basename(canonical!)
    const bytes = data.get(canonical!)!
    const target = path.join(UPLOAD_DIR, name)
    if (!existsSync(target) || sha256(await readFile(target)) !== sha256(bytes))
      await writeFile(target, bytes)
    kept.add(name)
    const metadata = RASTER.test(name)
      ? await sharp(bytes, { animated: false }).metadata()
      : undefined
    const upload = {
      name,
      width: metadata?.width,
      height: metadata?.height,
    }
    for (const strapiPath of group) uploads.set(strapiPath, upload)
    rest.forEach((other) => duplicates.push(`${other} -> ${name}`))
  }

  const { files, skipped } = strapiToPress(archive, (strapiPath) => {
    const upload = uploads.get(strapiPath)
    if (
      !upload &&
      !missing.includes(strapiPath) &&
      !notImages.includes(strapiPath)
    )
      throw new Error(`Upload was not collected: ${strapiPath}`)
    return upload
  })

  await rm(PRESS_DIR, { recursive: true, force: true })
  for (const [file, content] of files) {
    const target = path.join(REPO_ROOT, file)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, content)
  }

  const referenced = new Set<string>()
  for (const file of await listFiles(path.join(REPO_ROOT, 'content')))
    for (const match of (await readFile(file, 'utf8')).matchAll(
      /\/cms\/uploads\/([^"'\s<>)?#&]+)/g
    ))
      referenced.add(match[1]!)
  const removed: string[] = []
  for (const name of await readdir(UPLOAD_DIR))
    if (STRAPI_NAME.test(name) && !kept.has(name) && !referenced.has(name)) {
      await rm(path.join(UPLOAD_DIR, name))
      removed.push(name)
    }

  const posts = archive.posts
  const bytes = [...kept].reduce(
    (total, name) => total + data.get(`/uploads/${name}`)!.byteLength,
    0
  )
  console.log(
    JSON.stringify(
      {
        articles: posts.filter((post) => post.attributes.type === 'Article')
          .length,
        episodes: posts.filter((post) => post.attributes.type === 'Episode')
          .length,
        shows: archive.shows.length,
        authors: archive.authors.length,
        tags: archive.tags.length,
        files: files.size,
        uploadsReferenced: paths.length,
        uploadsWritten: kept.size,
        uploadBytes: bytes,
        missingInStrapi: missing,
        notImages,
        duplicates,
        removedUploads: removed,
        skipped,
        draftsNotImported: drafts,
      },
      null,
      2
    )
  )
}

await main()
