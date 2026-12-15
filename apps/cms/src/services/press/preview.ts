import {
  createMediaHtmlSanitiser,
  estimateReadingTime,
  normaliseMediaArticleHtml,
  normaliseSummaryHtml,
  stripBlogHtml,
  type BlogArticleDetail,
  type BlogAuthor,
  type BlogImage,
  type BlogPodcastDetail,
  type BlogPodcastShow,
  type BlogPostMeta,
  type BlogTag,
} from '@repo/media/content'
import type { Payload, PayloadRequest } from 'payload'

import {
  findPressDocs,
  pressRichTextHtml,
  relationId,
  toPressBlocks,
  type PressBlockDoc,
  type PressCollectionSlug,
  type RelationValue,
} from '@/services/content-workflow/press-records'

import { pressPreviewWebUrl } from '@/components/press-preview/web-url'

import { collectUploadIds, mediaKey } from './lexical-to-html'
import { withSiteLinks } from './preview-html'
import { PRESS_PREVIEW_ROUTES } from './preview-routes'

const wakuBlogSlugs = async (
  payload: Payload,
  req: PayloadRequest | undefined
): Promise<string[]> => {
  const { docs } = await payload.find({
    collection: 'press-articles',
    req,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: { slug: true },
    where: {
      and: [
        { _status: { equals: 'published' } },
        { fromWakuBlog: { equals: true } },
      ],
    },
  })
  return docs.map((doc) => String(doc.slug))
}

const previewSanitiser = async (
  payload: Payload,
  req: PayloadRequest | undefined
) =>
  createMediaHtmlSanitiser({
    routes: PRESS_PREVIEW_ROUTES,
    migratedWakuSlugs: await wakuBlogSlugs(payload, req),
  })

export type PressPreviewCollection = 'press-articles' | 'press-episodes'

type Doc = Record<string, unknown>

export interface PressPreviewImages {
  [publicPath: string]: string
}

export interface PressArticlePreview {
  post: BlogArticleDetail
  images: PressPreviewImages
  hideDuplicateHero: boolean
}

export interface PressEpisodePreview {
  post: BlogPodcastDetail
  images: PressPreviewImages
}

interface PreviewMediaFile {
  publicPath: string
  url: string
  alt: string
  width: number
  height: number
}

type PreviewMedia = ReadonlyMap<string, PreviewMediaFile>

const SAME_AUTHOR_LIMIT = 10
const RICH_TEXT_FIELDS = [
  'summary',
  'body',
  'credits',
  'transcript',
  'description',
] as const

const text = (value: unknown): string =>
  typeof value === 'string' ? value : ''

const relationList = (value: unknown): RelationValue[] =>
  Array.isArray(value) ? (value as RelationValue[]) : []

const ids = (values: readonly RelationValue[]): string[] =>
  values.map(relationId).filter((id) => id !== null)

const toPreviewMediaFile = (doc: Doc): PreviewMediaFile | null => {
  const filename = text(doc.filename)
  const publicPath =
    text(doc.publicPath) || (filename ? `/cms/uploads/${filename}` : '')
  const url = text(doc.url) || (filename ? `/api/media/file/${filename}` : '')
  if (!publicPath || !url) return null
  return {
    publicPath,
    url,
    alt: text(doc.alt),
    width: typeof doc.width === 'number' ? doc.width : 0,
    height: typeof doc.height === 'number' ? doc.height : 0,
  }
}

const loadMedia = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  docs: readonly Doc[],
  imageFields: readonly string[]
): Promise<PreviewMedia> => {
  const wanted = new Set<string>()
  for (const doc of docs) {
    for (const field of imageFields) {
      const id = relationId(doc[field] as RelationValue)
      if (id) wanted.add(id)
    }
    for (const id of collectUploadIds(
      RICH_TEXT_FIELDS.map((field) => doc[field])
    ))
      wanted.add(id)
  }
  const found = await findPressDocs(payload, req, 'media', [...wanted])
  const media = new Map<string, PreviewMediaFile>()
  for (const doc of found) {
    const file = toPreviewMediaFile(doc)
    if (file) media.set(String(doc.id), file)
  }
  return media
}

const html = (
  doc: Doc,
  field: (typeof RICH_TEXT_FIELDS)[number],
  media: PreviewMedia
) => {
  try {
    return pressRichTextHtml(doc, field, media)
  } catch {
    return ''
  }
}

const toImage = (
  doc: Doc,
  field: string,
  media: PreviewMedia,
  fallbackAlt: string
): BlogImage | null => {
  const id = mediaKey(doc[field])
  const file = id ? media.get(id) : undefined
  if (!file) return null
  const alt = text(doc[`${field}Alt`])
  const caption = text(doc[`${field}Caption`])
  return {
    url: file.publicPath,
    alt:
      doc[`${field}Decorative`] === true ? '' : alt || file.alt || fallbackAlt,
    width: file.width,
    height: file.height,
    ...(caption && { caption }),
  }
}

const namesFor = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  collection: PressCollectionSlug,
  values: readonly RelationValue[]
): Promise<Array<{ id: string; name: string }>> => {
  const wanted = ids(values)
  const docs = await findPressDocs(payload, req, collection, wanted)
  const byId = new Map(docs.map((doc) => [String(doc.id), text(doc.name)]))
  return wanted
    .map((id) => ({ id, name: byId.get(id) ?? '' }))
    .filter((entry) => entry.name.length > 0)
}

const isoDate = (value: unknown): string | null => {
  if (typeof value !== 'string' || value === '') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const postMeta = (
  doc: Doc,
  media: PreviewMedia,
  authors: BlogAuthor[],
  tags: BlogTag[]
): BlogPostMeta => {
  const summary = html(doc, 'summary', media)
  const title = text(doc.title)
  const publishedAt = isoDate(doc.publishedAt)
  return {
    id: String(doc.id ?? ''),
    slug: text(doc.slug),
    title,
    subtitle: text(doc.subtitle) || undefined,
    summary: stripBlogHtml(summary),
    summaryHtml: normaliseSummaryHtml(summary),
    publishedAt,
    modifiedAt: publishedAt,
    createdAt: publishedAt,
    tags,
    authors,
    coverImage: toImage(doc, 'coverImage', media, title),
    ogImage: toImage(doc, 'ogImage', media, title),
    isDraft: doc._status !== 'published',
    discourseTopicId:
      typeof doc.discourseTopicId === 'number'
        ? doc.discourseTopicId
        : undefined,
  }
}

const inOrder = (docs: readonly Doc[], wanted: readonly string[]): Doc[] => {
  const byId = new Map(docs.map((doc) => [String(doc.id), doc]))
  return wanted.flatMap((id): Doc[] => {
    const doc = byId.get(id)
    return doc ? [doc] : []
  })
}

const findRelated = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: Doc,
  collection: PressPreviewCollection
): Promise<Doc[]> => {
  const wanted = relatedIds(doc, collection)
  return inOrder(await findPressDocs(payload, req, collection, wanted), wanted)
}

const relatedIds = (doc: Doc, collection: PressPreviewCollection): string[] =>
  (Array.isArray(doc.relatedPosts) ? doc.relatedPosts : [])
    .filter(
      (ref): ref is { relationTo: string; value: RelationValue } =>
        typeof ref === 'object' &&
        ref !== null &&
        (ref as { relationTo?: unknown }).relationTo === collection
    )
    .map((ref) => relationId(ref.value))
    .filter((id) => id !== null)

const sameAuthorDocs = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: Doc,
  authorIds: readonly string[]
): Promise<Doc[]> => {
  if (authorIds.length === 0) return []
  const { docs } = await payload.find({
    collection: 'press-articles',
    req,
    depth: 0,
    limit: SAME_AUTHOR_LIMIT,
    overrideAccess: true,
    sort: '-publishedAt',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { authors: { in: [...authorIds] } },
        ...(doc.id === undefined ? [] : [{ id: { not_equals: doc.id } }]),
      ],
    },
  })
  return docs as unknown as Doc[]
}

const previewImages = (media: PreviewMedia): PressPreviewImages =>
  Object.fromEntries(
    [...media.values()].map((file) => [file.publicPath, file.url])
  )

const blocksOf = (doc: Doc) =>
  toPressBlocks(
    Array.isArray(doc.blocks) ? (doc.blocks as PressBlockDoc[]) : []
  )

export const buildPressArticlePreview = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: Doc
): Promise<PressArticlePreview> => {
  const authorValues = relationList(doc.authors)
  const [authors, tags, related, sameAuthors, { sanitiseMediaArticle }] =
    await Promise.all([
      namesFor(payload, req, 'press-authors', authorValues),
      namesFor(payload, req, 'press-tags', relationList(doc.tags)),
      findRelated(payload, req, doc, 'press-articles'),
      sameAuthorDocs(payload, req, doc, ids(authorValues)),
      previewSanitiser(payload, req),
    ])
  const others = [...related, ...sameAuthors]
  const media = await loadMedia(
    payload,
    req,
    [doc, ...others],
    ['coverImage', 'ogImage']
  )
  const meta = (other: Doc) => postMeta(other, media, [], [])
  const body = normaliseMediaArticleHtml(html(doc, 'body', media))
  const post = sanitiseMediaArticle({
    ...postMeta(doc, media, authors, tags),
    type: 'article',
    readingTime: estimateReadingTime(body.html),
    toc: body.toc,
    footnotes: body.footnotes,
    bodyHtml: body.html || undefined,
    blocks: blocksOf(doc),
    relatedArticles: related.map(meta),
    articlesFromSameAuthors: sameAuthors.map(meta),
  })
  return {
    post: withSiteLinks(post, pressPreviewWebUrl()),
    images: previewImages(media),
    hideDuplicateHero: doc.fromWakuBlog === true,
  }
}

const showPreview = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  value: unknown
): Promise<{ show?: BlogPodcastShow; media: PreviewMedia }> => {
  const [doc] = await findPressDocs(
    payload,
    req,
    'press-shows',
    ids([value as RelationValue])
  )
  if (!doc) return { media: new Map() }
  const [media, hosts] = await Promise.all([
    loadMedia(payload, req, [doc], ['logo']),
    namesFor(payload, req, 'press-authors', relationList(doc.hosts)),
  ])
  const description = html(doc, 'description', media)
  return {
    show: {
      id: String(doc.id),
      slug: text(doc.slug),
      title: text(doc.title),
      description,
      descriptionText: stripBlogHtml(description),
      logo: toImage(doc, 'logo', media, text(doc.title)),
      hosts,
    },
    media,
  }
}

const channelsOf = (doc: Doc) =>
  (Array.isArray(doc.channels) ? doc.channels : [])
    .map((channel) => ({
      name: text((channel as Doc).name),
      url: text((channel as Doc).url),
    }))
    .filter((channel) => channel.name !== '' && channel.url !== '')

export const buildPressEpisodePreview = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: Doc
): Promise<PressEpisodePreview> => {
  const [authors, tags, related, show, { sanitiseMediaPodcast }] =
    await Promise.all([
      namesFor(payload, req, 'press-authors', relationList(doc.authors)),
      namesFor(payload, req, 'press-tags', relationList(doc.tags)),
      findRelated(payload, req, doc, 'press-episodes'),
      showPreview(payload, req, doc.show),
      previewSanitiser(payload, req),
    ])
  const media = await loadMedia(
    payload,
    req,
    [doc, ...related],
    ['coverImage', 'ogImage']
  )
  const showSlug = show.show?.slug ?? ''
  const relatedEpisode = (other: Doc): BlogPodcastDetail => ({
    ...postMeta(other, media, [], []),
    type: 'podcast',
    description: '',
    showSlug,
    channels: [],
    credits: [],
    transcription: [],
    relatedEpisodes: [],
    footnotes: [],
  })
  const body = normaliseMediaArticleHtml(html(doc, 'body', media))
  const credits = html(doc, 'credits', media)
  const meta = postMeta(doc, media, authors, tags)
  const post = sanitiseMediaPodcast({
    ...meta,
    type: 'podcast',
    description: meta.summary,
    episodeNumber:
      typeof doc.episodeNumber === 'number' ? doc.episodeNumber : undefined,
    showSlug,
    show: show.show,
    channels: channelsOf(doc),
    credits: [],
    creditsHtml: credits ? normaliseMediaArticleHtml(credits).html : undefined,
    transcription: [],
    bodyHtml: body.html || undefined,
    blocks: blocksOf(doc),
    relatedEpisodes: related.map(relatedEpisode),
    footnotes: body.footnotes,
  })
  return {
    post: withSiteLinks(post, pressPreviewWebUrl()),
    images: { ...previewImages(show.media), ...previewImages(media) },
  }
}
