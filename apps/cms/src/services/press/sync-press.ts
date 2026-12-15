import { stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { lookup } from 'mrmime'
import type { Payload } from 'payload'
import sharp from 'sharp'

import { getPressLibrary, type PressLibrary } from '@repo/content/loaders'
import {
  PRESS_UPLOAD_PREFIX,
  type PressBlock,
  type PressImage,
  type PressPostRef,
} from '@repo/content/schemas'

import { SKIP_CONTENT_PR_CONTEXT } from '@/collections/content-pr-hooks'

import { collectHtmlImageSources, type PressUploadRef } from './html-to-lexical'
import { seedRichText, type PressHtmlSources } from './html-sources'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_PUBLIC_ROOT = path.resolve(dirname, '../../../../web/public')

type Collection =
  | 'press-authors'
  | 'press-tags'
  | 'press-shows'
  | 'press-articles'
  | 'press-episodes'

export interface PressSyncResult {
  created: number
  updated: number
  skipped: number
}

type Id = string | number

const context = { [SKIP_CONTENT_PR_CONTEXT]: true }

const ensureMedia = async (
  payload: Payload,
  publicPath: string,
  publicRoot: string,
  known?: { alt: string; width: number; height: number }
): Promise<PressUploadRef | null> => {
  const { docs } = await payload.find({
    collection: 'media',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { publicPath: { equals: publicPath } },
  })
  const existing = docs[0]
  if (existing?.width && existing.height)
    return {
      id: existing.id,
      publicPath,
      alt: existing.alt,
      width: existing.width,
      height: existing.height,
    }
  const filename = publicPath.slice(PRESS_UPLOAD_PREFIX.length)
  const localPath = path.join(publicRoot, 'cms/uploads', filename)
  const info = await stat(localPath).catch(() => null)
  if (!info?.isFile() || filename.includes('/')) return null
  const metadata = known ?? (await sharp(localPath).metadata())
  if (!metadata.width || !metadata.height) return null
  const created = await payload.db.create({
    collection: 'media',
    data: {
      alt: known?.alt ?? '',
      publicPath,
      filename,
      url: publicPath,
      mimeType: lookup(filename) ?? 'application/octet-stream',
      filesize: info.size,
      width: metadata.width,
      height: metadata.height,
    },
  })
  return {
    id: created.id as Id,
    publicPath,
    alt: known?.alt ?? '',
    width: metadata.width,
    height: metadata.height,
  }
}

const collectImages = (library: PressLibrary) => {
  const images = new Map<string, PressImage | undefined>()
  const add = (image?: PressImage) => {
    if (image) images.set(image.src, image)
  }
  const addHtml = (html?: string) => {
    for (const src of collectHtmlImageSources(html ?? ''))
      if (src.startsWith(PRESS_UPLOAD_PREFIX) && !images.has(src))
        images.set(src, undefined)
  }
  library.authors.forEach((author) => add(author.avatar))
  for (const show of library.shows) {
    add(show.logo)
    addHtml(show.description)
  }
  for (const post of [...library.articles, ...library.episodes]) {
    add(post.coverImage)
    add(post.ogImage)
    addHtml(post.summary)
    addHtml(post.bodyHtml)
  }
  for (const episode of library.episodes) {
    addHtml(episode.credits)
    addHtml(episode.transcriptHtml)
  }
  return images
}

const toBlockDocs = (blocks: readonly PressBlock[]) =>
  blocks.map((block) =>
    block.type === 'rich-text'
      ? { blockType: 'richText', body: block.body }
      : block.type === 'code-block'
        ? { blockType: 'codeBlock', language: block.language, code: block.code }
        : {
            blockType: 'interactiveEmbed',
            title: block.title,
            fullHtml: block.fullHtml,
            html: block.html,
            css: block.css,
            js: block.js,
            height: block.height,
          }
  )

export const syncPressContent = async (
  payload: Payload,
  { publicRoot = DEFAULT_PUBLIC_ROOT }: { publicRoot?: string } = {}
): Promise<PressSyncResult> => {
  const library = await getPressLibrary()
  const result: PressSyncResult = { created: 0, updated: 0, skipped: 0 }

  const uploads = new Map<string, PressUploadRef>()
  for (const [src, image] of collectImages(library)) {
    const upload = await ensureMedia(payload, src, publicRoot, image)
    if (upload) uploads.set(src, upload)
  }
  const imageData = (field: string, image?: PressImage) => {
    const upload = image ? uploads.get(image.src) : undefined
    return {
      [field]: upload?.id ?? null,
      [`${field}Alt`]:
        image && upload && image.alt !== upload.alt ? image.alt : null,
      [`${field}Caption`]: image?.caption ?? null,
      [`${field}Decorative`]: Boolean(
        image && upload && image.alt === '' && upload.alt !== ''
      ),
    }
  }

  const rich = (sources: PressHtmlSources, field: string, html?: string) => {
    if (html === undefined || html === '') return null
    const { value, source } = seedRichText(html, uploads)
    sources[field] = source
    return value
  }

  const ids = new Map<string, Id>()
  const idOf = (collection: Collection, key: string): Id => {
    const id = ids.get(`${collection}:${key}`)
    if (id === undefined) throw new Error(`${collection} ${key} was not synced`)
    return id
  }

  const upsert = async (
    collection: Collection,
    key: string,
    slug: string,
    data: Record<string, unknown>,
    drafts: boolean
  ): Promise<boolean> => {
    const { docs } = await payload.find({
      collection,
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: slug } },
    })
    const existing = docs[0]
    const values = drafts ? { ...data, _status: 'published' } : data
    if (!existing) {
      const created = await payload.create({
        collection,
        data: values as never,
        context,
        overrideAccess: true,
      })
      ids.set(`${collection}:${key}`, created.id)
      result.created++
      return true
    }
    ids.set(`${collection}:${key}`, existing.id)
    if (drafts) {
      const { docs: versions } = await payload.findVersions({
        collection,
        depth: 0,
        limit: 1,
        sort: '-updatedAt',
        overrideAccess: true,
        where: { parent: { equals: existing.id } },
      })
      const latest = versions[0]?.version as { _status?: string } | undefined
      if (latest?._status === 'draft') {
        result.skipped++
        return false
      }
    }
    if (!drafts) {
      const pending = await payload.count({
        collection: 'resource-renames',
        overrideAccess: true,
        where: {
          list: {
            equals:
              collection === 'press-authors' ? 'press-author' : 'press-tag',
          },
          or: [{ fromSlug: { equals: slug } }, { toSlug: { equals: slug } }],
        },
      })
      if (pending.totalDocs > 0) {
        result.skipped++
        return false
      }
    }
    await payload.update({
      collection,
      id: existing.id,
      data: values as never,
      context,
      overrideAccess: true,
    })
    result.updated++
    return true
  }

  for (const author of library.authors)
    await upsert(
      'press-authors',
      author.slug,
      author.slug,
      {
        slug: author.slug,
        name: author.name,
        legacyId: author.legacyId ?? null,
        ...imageData('avatar', author.avatar),
      },
      false
    )
  for (const tag of library.tags)
    await upsert(
      'press-tags',
      tag.slug,
      tag.slug,
      { slug: tag.slug, name: tag.name, legacyId: tag.legacyId ?? null },
      false
    )
  for (const show of library.shows) {
    const sources: PressHtmlSources = {}
    const description = rich(sources, 'description', show.description)
    await upsert(
      'press-shows',
      show.slug,
      show.slug,
      {
        slug: show.slug,
        title: show.title,
        legacyId: show.legacyId ?? null,
        ...imageData('logo', show.logo),
        description,
        hosts: show.hosts.map((host) => idOf('press-authors', host)),
        pressHtmlSources: sources,
      },
      true
    )
  }

  const postKey = (ref: PressPostRef) =>
    ref.type === 'article' ? ref.slug : `${ref.show}/${ref.slug}`
  const postData = (
    post: PressLibrary['articles'][number],
    sources: PressHtmlSources
  ) => ({
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle ?? null,
    publishedAt: post.publishedAt,
    featured: post.featured,
    legacyId: post.legacyId ?? null,
    discourseTopicId: post.discourseTopicId ?? null,
    ...imageData('coverImage', post.coverImage),
    ...imageData('ogImage', post.ogImage),
    summary: rich(sources, 'summary', post.summary),
    body: rich(sources, 'body', post.bodyHtml),
    authors: post.authors.map((slug) => idOf('press-authors', slug)),
    tags: post.tags.map((slug) => idOf('press-tags', slug)),
    blocks: toBlockDocs(post.blocks),
  })

  const written = new Set<string>()
  for (const article of library.articles) {
    const sources: PressHtmlSources = {}
    const data = postData(article, sources)
    if (
      await upsert(
        'press-articles',
        article.slug,
        article.slug,
        {
          ...data,
          fromWakuBlog: article.fromWakuBlog ?? false,
          pressHtmlSources: sources,
        },
        true
      )
    )
      written.add(`press-articles:${article.slug}`)
  }
  for (const episode of library.episodes) {
    const sources: PressHtmlSources = {}
    const data = postData(episode, sources)
    const key = `${episode.show}/${episode.slug}`
    if (
      await upsert(
        'press-episodes',
        key,
        episode.slug,
        {
          ...data,
          show: idOf('press-shows', episode.show),
          episodeNumber: episode.episodeNumber ?? null,
          channels: episode.channels,
          credits: rich(sources, 'credits', episode.credits),
          transcript: rich(sources, 'transcript', episode.transcriptHtml),
          pressHtmlSources: sources,
        },
        true
      )
    )
      written.add(`press-episodes:${key}`)
  }

  const relatedTo = (ref: PressPostRef) => {
    const collection =
      ref.type === 'article' ? 'press-articles' : 'press-episodes'
    return { relationTo: collection, value: idOf(collection, postKey(ref)) }
  }
  const posts: Array<[Collection, string, PressPostRef[]]> = [
    ...library.articles.map((post): [Collection, string, PressPostRef[]] => [
      'press-articles',
      post.slug,
      post.relatedPosts,
    ]),
    ...library.episodes.map((post): [Collection, string, PressPostRef[]] => [
      'press-episodes',
      `${post.show}/${post.slug}`,
      post.relatedPosts,
    ]),
  ]
  for (const [collection, key, related] of posts) {
    if (!written.has(`${collection}:${key}`)) continue
    await payload.update({
      collection,
      id: idOf(collection, key),
      data: {
        relatedPosts: related.map(relatedTo),
        _status: 'published',
      } as never,
      context,
      overrideAccess: true,
    })
  }

  return result
}
