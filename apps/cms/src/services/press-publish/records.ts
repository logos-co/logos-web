import {
  PRESS_AUTHORS_PATH,
  PRESS_POST_FILES,
  PRESS_TAGS_PATH,
  pressArticleDir,
  pressEpisodeDir,
  pressShowPath,
} from '@repo/content/schemas'
import type { Payload } from 'payload'

import {
  relationId,
  showSlugFor,
  type RelationValue,
} from '../content-workflow/press-records'

export const PRESS_PUBLISH_COLLECTIONS = [
  'press-articles',
  'press-episodes',
  'press-shows',
] as const

export type PressPublishCollection = (typeof PRESS_PUBLISH_COLLECTIONS)[number]

export const isPressPublishCollection = (
  value: unknown
): value is PressPublishCollection =>
  PRESS_PUBLISH_COLLECTIONS.some((collection) => collection === value)

export const LIVE_SITE_URL = 'https://logos.co'

export interface PressPublishRecord {
  collection: PressPublishCollection
  id: string | number
  published: boolean
  title: string
  kind: 'Post' | 'Podcast-show'
  targetPath: string
  files: string[]
  oldDirs: string[]
  liveUrl: string
  relations: PressRecordRelation[]
}

export interface PressRecordRelation {
  kind: 'authors' | 'tags'
  path: string
  slugs: string[]
}

export const PRESS_RELATION_LISTS = [
  { kind: 'authors', path: PRESS_AUTHORS_PATH, collection: 'press-authors' },
  { kind: 'tags', path: PRESS_TAGS_PATH, collection: 'press-tags' },
] as const

interface StoredRecord {
  id: string | number
  _status?: string | null
  slug: string
  title: string
  show?: RelationValue
  authors?: RelationValue[] | null
  hosts?: RelationValue[] | null
  tags?: RelationValue[] | null
}

export const describePressRecord = (
  collection: PressPublishCollection,
  doc: StoredRecord,
  showSlug?: string,
  oldDirs: string[] = [],
  relations: PressRecordRelation[] = []
): PressPublishRecord => {
  const base = {
    collection,
    id: doc.id,
    published: doc._status === 'published',
    title: doc.title,
    oldDirs,
    relations,
  }
  if (collection === 'press-shows') {
    const path = pressShowPath(doc.slug)
    return {
      ...base,
      kind: 'Podcast-show',
      targetPath: path,
      files: [path],
      liveUrl: `${LIVE_SITE_URL}/media/podcasts`,
    }
  }
  const dir =
    collection === 'press-articles'
      ? pressArticleDir(doc.slug)
      : pressEpisodeDir(showSlug ?? '', doc.slug)
  return {
    ...base,
    kind: 'Post',
    targetPath: `${dir}/${PRESS_POST_FILES.index}`,
    files: [
      `${dir}/${PRESS_POST_FILES.index}`,
      `${dir}/${PRESS_POST_FILES.body}`,
      ...(collection === 'press-episodes'
        ? [`${dir}/${PRESS_POST_FILES.transcript}`]
        : []),
    ],
    liveUrl:
      collection === 'press-articles'
        ? `${LIVE_SITE_URL}/media/article/${doc.slug}`
        : `${LIVE_SITE_URL}/media/podcasts/${showSlug}/${doc.slug}`,
  }
}

export const loadPressRecord = async (
  payload: Payload,
  collection: PressPublishCollection,
  id: string | number
): Promise<PressPublishRecord> => {
  const doc = (await payload.findByID({
    collection,
    id,
    depth: 0,
    overrideAccess: true,
  })) as unknown as StoredRecord
  const showSlug =
    collection === 'press-episodes'
      ? await showSlugFor(payload, undefined, doc.show)
      : undefined
  const { docs: renames } =
    collection === 'press-shows'
      ? { docs: [] }
      : await payload.find({
          collection: 'resource-renames',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          where: {
            record: {
              equals: `${collection === 'press-articles' ? 'press-article' : 'press-episode'}:${id}`,
            },
          },
        })
  const linked = {
    authors: collection === 'press-shows' ? doc.hosts : doc.authors,
    tags: collection === 'press-shows' ? [] : doc.tags,
  }
  const relations: PressRecordRelation[] = []
  for (const list of PRESS_RELATION_LISTS) {
    const ids = (linked[list.kind] ?? [])
      .map(relationId)
      .filter((value): value is string => value !== null)
    if (!ids.length) continue
    const { docs } = await payload.find({
      collection: list.collection,
      depth: 0,
      limit: ids.length,
      pagination: false,
      overrideAccess: true,
      where: { id: { in: ids } },
    })
    relations.push({
      kind: list.kind,
      path: list.path,
      slugs: docs.map((related) => related.slug),
    })
  }
  return describePressRecord(
    collection,
    doc,
    showSlug,
    renames.map((rename) => rename.fromSlug),
    relations
  )
}
