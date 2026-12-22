import {
  getBranchSha,
  getFileBlobShas,
  getGithubConfig,
  type FileChange,
} from '@repo/content/github'
import {
  PRESS_POST_FILES,
  pressImageSchema,
  type PressBlock,
  type PressImage,
  type PressPostRef,
} from '@repo/content/schemas'
import { APIError, type Payload, type PayloadRequest } from 'payload'

import {
  parseHtmlSources,
  richTextToHtml,
  type PressRichTextField,
} from '@/services/press/html-sources'
import {
  collectUploadIds,
  mediaKey,
  type PressMediaFile,
  type PressMediaLookup,
} from '@/services/press/lexical-to-html'

import { toTextFileChange } from './fixture-helpers'

export type RelationValue =
  | string
  | number
  | { id: string | number; [key: string]: unknown }
  | null
  | undefined

export type PressCollectionSlug =
  | 'press-articles'
  | 'press-episodes'
  | 'press-shows'
  | 'press-authors'
  | 'press-tags'

export interface PressBlockDoc {
  blockType: 'richText' | 'codeBlock' | 'interactiveEmbed'
  body?: string | null
  language?: string | null
  code?: string | null
  title?: string | null
  fullHtml?: string | null
  html?: string | null
  css?: string | null
  js?: string | null
  height?: number | null
}

export interface PressPostDocLike {
  id: string | number
  _status?: 'draft' | 'published' | null
  slug: string
  title: string
  subtitle?: string | null
  publishedAt?: string | null
  featured?: boolean | null
  legacyId?: number | null
  discourseTopicId?: number | null
  coverImage?: RelationValue
  coverImageAlt?: string | null
  coverImageCaption?: string | null
  ogImageAlt?: string | null
  ogImageCaption?: string | null
  coverImageDecorative?: boolean | null
  ogImageDecorative?: boolean | null
  ogImage?: RelationValue
  summary?: unknown
  body?: unknown
  authors?: RelationValue[] | null
  tags?: RelationValue[] | null
  relatedPosts?: Array<{
    relationTo: 'press-articles' | 'press-episodes'
    value: RelationValue
  }> | null
  blocks?: PressBlockDoc[] | null
  pressHtmlSources?: unknown
}

export const relationId = (value: RelationValue): string | null =>
  value === null || value === undefined ? null : mediaKey(value)

const optional = <T>(value: T | null | undefined): T | undefined =>
  value === null || value === undefined || value === '' ? undefined : value

export const findPreviousPublished = async <TDoc>(
  payload: Payload,
  req: PayloadRequest | undefined,
  collection: 'press-articles' | 'press-episodes' | 'press-shows',
  id: string | number
): Promise<TDoc | undefined> => {
  const { docs } = await payload.findVersions({
    collection,
    req,
    depth: 0,
    limit: 2,
    pagination: false,
    sort: '-updatedAt',
    overrideAccess: true,
    where: {
      and: [
        { parent: { equals: id } },
        { 'version._status': { equals: 'published' } },
      ],
    },
  })
  return docs[1]?.version as TDoc | undefined
}

type Docs = Array<Record<string, unknown> & { id: string | number }>

export const findPressDocs = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  collection: PressCollectionSlug | 'media',
  ids: readonly string[]
): Promise<Docs> => {
  if (ids.length === 0) return []
  const { docs } = await payload.find({
    collection,
    req,
    depth: 0,
    limit: ids.length,
    pagination: false,
    overrideAccess: true,
    where: { id: { in: [...ids] } },
  })
  return docs as unknown as Docs
}

export const slugsById = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  collection: PressCollectionSlug,
  values: readonly RelationValue[] | null | undefined
): Promise<string[]> => {
  const ids = (values ?? []).map(relationId).filter((id) => id !== null)
  const docs = await findPressDocs(payload, req, collection, ids)
  const slugs = new Map(docs.map((doc) => [String(doc.id), String(doc.slug)]))
  return ids.map((id) => {
    const slug = slugs.get(id)
    if (!slug) throw new Error(`${collection} ${id} no longer exists`)
    return slug
  })
}

export const showSlugFor = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  show: RelationValue
): Promise<string> => {
  const [slug] = await slugsById(payload, req, 'press-shows', [show])
  if (!slug) throw new Error('An episode needs a podcast show')
  return slug
}

const toMediaFile = (doc: Record<string, unknown>): PressMediaFile | null => {
  const publicPath =
    typeof doc.publicPath === 'string' && doc.publicPath
      ? doc.publicPath
      : typeof doc.filename === 'string'
        ? `/cms/uploads/${doc.filename}`
        : null
  if (
    !publicPath ||
    typeof doc.width !== 'number' ||
    typeof doc.height !== 'number'
  )
    return null
  return {
    publicPath,
    alt: typeof doc.alt === 'string' ? doc.alt : '',
    width: doc.width,
    height: doc.height,
  }
}

export const loadPressMedia = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  images: readonly RelationValue[],
  richText: readonly unknown[]
): Promise<PressMediaLookup> => {
  const ids = new Set([
    ...images.map(relationId).filter((id) => id !== null),
    ...collectUploadIds(richText),
  ])
  const docs = await findPressDocs(payload, req, 'media', [...ids])
  const media = new Map<string, PressMediaFile>()
  for (const doc of docs) {
    const file = toMediaFile(doc)
    if (file) media.set(String(doc.id), file)
  }
  for (const id of ids)
    if (!media.has(id))
      throw new Error(`media ${id} is missing or is not a raster image`)
  return media
}

export const toPressImage = (
  doc: object,
  field: string,
  media: PressMediaLookup
): PressImage | undefined => {
  const values = doc as Record<string, unknown>
  const id = relationId(values[field] as RelationValue)
  const file = id ? media.get(id) : undefined
  if (!file) return undefined
  const alt = values[`${field}Alt`]
  const caption = values[`${field}Caption`]
  return pressImageSchema.parse({
    src: file.publicPath,
    alt:
      values[`${field}Decorative`] === true
        ? ''
        : typeof alt === 'string' && alt !== ''
          ? alt
          : file.alt,
    width: file.width,
    height: file.height,
    ...(typeof caption === 'string' && caption !== '' && { caption }),
  })
}

export const pressRichTextHtml = (
  doc: { pressHtmlSources?: unknown } & Partial<
    Record<PressRichTextField, unknown>
  >,
  field: PressRichTextField,
  media: PressMediaLookup
): string =>
  richTextToHtml(
    doc[field],
    parseHtmlSources(doc.pressHtmlSources)[field],
    media
  )

export const toPressBlocks = (
  blocks: PressBlockDoc[] | null | undefined
): PressBlock[] =>
  (blocks ?? []).map((block): PressBlock => {
    if (block.blockType === 'richText')
      return { type: 'rich-text', body: block.body ?? '' }
    if (block.blockType === 'codeBlock')
      return {
        type: 'code-block',
        language: optional(block.language),
        code: block.code ?? '',
      }
    return {
      type: 'interactive-embed',
      title: optional(block.title),
      fullHtml: optional(block.fullHtml),
      html: block.html ?? '',
      css: optional(block.css),
      js: optional(block.js),
      height: optional(block.height),
    }
  })

export const resolveRelatedPosts = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  related: PressPostDocLike['relatedPosts']
): Promise<PressPostRef[]> => {
  const refs = related ?? []
  const articleIds = refs
    .filter((ref) => ref.relationTo === 'press-articles')
    .map((ref) => relationId(ref.value))
    .filter((id) => id !== null)
  const episodeIds = refs
    .filter((ref) => ref.relationTo === 'press-episodes')
    .map((ref) => relationId(ref.value))
    .filter((id) => id !== null)
  const [articles, episodes] = await Promise.all([
    findPressDocs(payload, req, 'press-articles', articleIds),
    findPressDocs(payload, req, 'press-episodes', episodeIds),
  ])
  const showIds = [
    ...new Set(
      episodes
        .map((episode) => relationId(episode.show as RelationValue))
        .filter((id) => id !== null)
    ),
  ]
  const showSlugs = await slugsById(payload, req, 'press-shows', showIds)
  const shows = new Map(showIds.map((id, index) => [id, showSlugs[index]!]))
  const byId = new Map<string, PressPostRef>([
    ...articles.map((doc): [string, PressPostRef] => [
      `press-articles:${doc.id}`,
      { type: 'article', slug: String(doc.slug) },
    ]),
    ...episodes.map((doc): [string, PressPostRef] => [
      `press-episodes:${doc.id}`,
      {
        type: 'episode',
        show: shows.get(relationId(doc.show as RelationValue) ?? '')!,
        slug: String(doc.slug),
      },
    ]),
  ])
  return refs.map((ref) => {
    const resolved = byId.get(`${ref.relationTo}:${relationId(ref.value)}`)
    if (!resolved) throw new Error('A related post no longer exists')
    return resolved
  })
}

export const htmlFileChange = (path: string, html: string): FileChange =>
  html.trim() === ''
    ? { path, deleted: true }
    : toTextFileChange(path, html.endsWith('\n') ? html : `${html}\n`)

export const postDirFiles = (
  dir: string,
  withTranscript: boolean
): string[] => [
  `${dir}/${PRESS_POST_FILES.index}`,
  `${dir}/${PRESS_POST_FILES.body}`,
  ...(withTranscript ? [`${dir}/${PRESS_POST_FILES.transcript}`] : []),
]

export const deleteDirChanges = (
  dirs: readonly string[],
  withTranscript: boolean
): FileChange[] =>
  dirs.flatMap((dir) =>
    postDirFiles(dir, withTranscript).map(
      (path): FileChange => ({ path, deleted: true })
    )
  )

interface MoveRow {
  id: string | number
  fromSlug: string
  toSlug: string
}

export const pendingPressMove = async ({
  payload,
  req,
  list,
  id,
  currentDir,
  previousDir,
}: {
  payload: Payload
  req: PayloadRequest | undefined
  list: 'press-article' | 'press-episode'
  id: string | number
  currentDir: string
  previousDir?: string
}): Promise<{ oldDirs: string[]; commit: () => Promise<void> }> => {
  const record = `${list}:${id}`
  const { docs } = await payload.db.find({
    collection: 'resource-renames',
    req,
    limit: 1,
    pagination: false,
    where: { record: { equals: record } },
  })
  let row = docs[0] as unknown as MoveRow | undefined
  if (row) {
    const base = await getBranchSha(getGithubConfig().prBaseBranch)
    const live = await getFileBlobShas(
      [`${row.fromSlug}/${PRESS_POST_FILES.index}`],
      base
    )
    if (live.size === 0) {
      await payload.db.deleteOne({
        collection: 'resource-renames',
        req,
        where: { id: { equals: row.id } },
      })
      row = undefined
    }
  }
  const oldDirs = [
    ...new Set([row?.fromSlug, previousDir].filter((dir) => dir !== undefined)),
  ].filter((dir) => dir !== currentDir)
  const commit = async () => {
    const from = row?.fromSlug ?? previousDir
    if (!from || from === currentDir) {
      if (row)
        await payload.db.deleteOne({
          collection: 'resource-renames',
          req,
          where: { id: { equals: row.id } },
        })
      return
    }
    if (row) {
      await payload.db.updateOne({
        collection: 'resource-renames',
        req,
        id: row.id,
        data: { toSlug: currentDir },
        returning: false,
      })
      return
    }
    await payload.db.create({
      collection: 'resource-renames',
      req,
      data: { record, list, fromSlug: from, toSlug: currentDir },
      returning: false,
    })
  }
  return { oldDirs, commit }
}

const REFERENCES: Partial<
  Record<
    PressCollectionSlug,
    Array<{ collection: PressCollectionSlug; field: string }>
  >
> = {
  'press-authors': [
    { collection: 'press-articles', field: 'authors' },
    { collection: 'press-episodes', field: 'authors' },
    { collection: 'press-shows', field: 'hosts' },
  ],
  'press-tags': [
    { collection: 'press-articles', field: 'tags' },
    { collection: 'press-episodes', field: 'tags' },
  ],
  'press-articles': [
    { collection: 'press-articles', field: 'relatedPosts' },
    { collection: 'press-episodes', field: 'relatedPosts' },
  ],
  'press-episodes': [
    { collection: 'press-articles', field: 'relatedPosts' },
    { collection: 'press-episodes', field: 'relatedPosts' },
  ],
}

const pointsAt = (
  entry: unknown,
  collection: PressCollectionSlug,
  id: string
): boolean => {
  if (typeof entry === 'object' && entry !== null && 'relationTo' in entry) {
    const ref = entry as { relationTo: unknown; value: RelationValue }
    return ref.relationTo === collection && relationId(ref.value) === id
  }
  return relationId(entry as RelationValue) === id
}

export const assertNotReferenced = async ({
  payload,
  req,
  collection,
  id,
  what,
}: {
  payload: Payload
  req: PayloadRequest | undefined
  collection: PressCollectionSlug
  id: string | number
  what: string
}): Promise<void> => {
  const key = String(id)
  const users: string[] = []
  for (const source of REFERENCES[collection] ?? []) {
    const { docs } = await payload.find({
      collection: source.collection,
      req,
      depth: 0,
      pagination: false,
      overrideAccess: true,
      where: { _status: { equals: 'published' } },
    })
    for (const doc of docs as unknown as Array<Record<string, unknown>>) {
      const value = doc[source.field]
      if (
        Array.isArray(value) &&
        value.some((entry) => pointsAt(entry, collection, key))
      )
        users.push(String(doc.title ?? doc.slug))
    }
  }
  if (users.length > 0)
    throw new APIError(
      `${what} is still used by ${users.slice(0, 5).join(', ')}${users.length > 5 ? ` and ${users.length - 5} more` : ''}. Remove those references and publish them first.`,
      409,
      undefined,
      true
    )
}
