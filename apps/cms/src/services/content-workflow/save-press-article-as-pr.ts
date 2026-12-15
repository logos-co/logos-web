import type { FileChange } from '@repo/content/github'
import {
  PRESS_POST_FILES,
  pressArticleDir,
  pressArticleIndexSchema,
  type PressArticleIndex,
  type PressPostRef,
} from '@repo/content/schemas'
import type { Payload, PayloadRequest } from 'payload'

import type { PressMediaLookup } from '@/services/press/lexical-to-html'

import { toJsonFileChange } from './fixture-helpers'
import {
  assertNotReferenced,
  deleteDirChanges,
  htmlFileChange,
  loadPressMedia,
  pendingPressMove,
  pressRichTextHtml,
  resolveRelatedPosts,
  slugsById,
  toPressBlocks,
  toPressImage,
  findPreviousPublished,
  type PressPostDocLike,
} from './press-records'
import {
  createContentDeletePrBody,
  createContentDeleteSubject,
  createContentUpdatePrBody,
  createContentUpdateSubject,
  saveAsPullRequest,
  type SaveAsPullRequestResult,
  type SaveContentAsPullRequestInput,
} from './save-as-pr'

export interface PressArticleDocLike extends PressPostDocLike {
  fromWakuBlog?: boolean | null
}

export interface ResolvedPressPost {
  authors: string[]
  tags: string[]
  relatedPosts: PressPostRef[]
  media: PressMediaLookup
}

export const resolvePressPost = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: PressPostDocLike,
  richText: readonly unknown[]
): Promise<ResolvedPressPost> => {
  const [authors, tags, relatedPosts, media] = await Promise.all([
    slugsById(payload, req, 'press-authors', doc.authors),
    slugsById(payload, req, 'press-tags', doc.tags),
    resolveRelatedPosts(payload, req, doc.relatedPosts),
    loadPressMedia(payload, req, [doc.coverImage, doc.ogImage], richText),
  ])
  return { authors, tags, relatedPosts, media }
}

export const buildPressPostIndex = (
  doc: PressPostDocLike,
  resolved: ResolvedPressPost
) => {
  const summary = pressRichTextHtml(doc, 'summary', resolved.media)
  return {
    schemaVersion: 1 as const,
    ...(doc.legacyId && { legacyId: doc.legacyId }),
    slug: doc.slug,
    title: doc.title,
    ...(doc.subtitle && { subtitle: doc.subtitle }),
    ...(summary && { summary }),
    publishedAt: doc.publishedAt
      ? new Date(doc.publishedAt).toISOString()
      : undefined,
    authors: resolved.authors,
    tags: resolved.tags,
    coverImage: toPressImage(doc, 'coverImage', resolved.media),
    ogImage: toPressImage(doc, 'ogImage', resolved.media),
    featured: doc.featured ?? false,
    ...(doc.discourseTopicId && { discourseTopicId: doc.discourseTopicId }),
    relatedPosts: resolved.relatedPosts,
    blocks: toPressBlocks(doc.blocks),
  }
}

export const buildPressArticleChanges = (
  doc: PressArticleDocLike,
  resolved: ResolvedPressPost
): FileChange[] => {
  const dir = pressArticleDir(doc.slug)
  const index: PressArticleIndex = pressArticleIndexSchema.parse({
    ...buildPressPostIndex(doc, resolved),
    ...(doc.fromWakuBlog && { fromWakuBlog: true }),
  })
  return [
    toJsonFileChange(`${dir}/${PRESS_POST_FILES.index}`, index),
    htmlFileChange(
      `${dir}/${PRESS_POST_FILES.body}`,
      pressRichTextHtml(doc, 'body', resolved.media)
    ),
  ]
}

const label = 'Press article'

export const savePressArticleAsPullRequest = async ({
  doc,
  payload,
  req,
  editor,
}: SaveContentAsPullRequestInput<PressArticleDocLike>): Promise<SaveAsPullRequestResult> => {
  const previous = await findPreviousPublished<typeof doc>(
    payload,
    req,
    'press-articles',
    doc.id
  )
  if (previous && previous.slug !== doc.slug)
    await assertNotReferenced({
      payload,
      req,
      collection: 'press-articles',
      id: doc.id,
      what: `The article "${previous.title}"`,
    })
  const resolved = await resolvePressPost(payload, req, doc, [
    doc.summary,
    doc.body,
  ])
  const move = await pendingPressMove({
    payload,
    req,
    list: 'press-article',
    id: doc.id,
    currentDir: pressArticleDir(doc.slug),
    previousDir: previous ? pressArticleDir(previous.slug) : undefined,
  })
  const subject = createContentUpdateSubject({
    scope: 'press-article',
    slug: doc.slug,
  })
  const result = await saveAsPullRequest({
    contentType: 'press-article',
    changes: [
      ...buildPressArticleChanges(doc, resolved),
      ...deleteDirChanges(move.oldDirs, false),
    ],
    pruneMissingDeletions: true,
    commitMessage: subject,
    prTitle: subject,
    prBody: createContentUpdatePrBody({
      displayName: doc.title,
      contentLabel: label,
      details: [
        `- updates: \`${pressArticleDir(doc.slug)}/${PRESS_POST_FILES.index}\``,
        ...move.oldDirs.map((dir) => `- moves from: \`${dir}\``),
      ],
    }),
    draft: true,
    editor,
    payload,
    req,
  })
  await move.commit()
  return result
}

export const deletePressArticleAsPullRequest = async ({
  doc,
  payload,
  req,
  editor,
}: SaveContentAsPullRequestInput<PressArticleDocLike>): Promise<SaveAsPullRequestResult> => {
  await assertNotReferenced({
    payload,
    req,
    collection: 'press-articles',
    id: doc.id,
    what: `The article "${doc.title}"`,
  })
  const dir = pressArticleDir(doc.slug)
  const subject = createContentDeleteSubject({
    scope: 'press-article',
    slug: doc.slug,
  })
  return saveAsPullRequest({
    contentType: 'press-article',
    changes: deleteDirChanges([dir], false),
    pruneMissingDeletions: true,
    commitMessage: subject,
    prTitle: subject,
    prBody: createContentDeletePrBody({
      displayName: doc.title,
      contentLabel: label,
      details: [`- deletes: \`${dir}\``],
    }),
    draft: true,
    editor,
    payload,
    req,
  })
}
