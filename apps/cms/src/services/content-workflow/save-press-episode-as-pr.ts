import type { FileChange } from '@repo/content/github'
import {
  PRESS_POST_FILES,
  pressEpisodeDir,
  pressEpisodeIndexSchema,
  type PressChannelName,
  type PressEpisodeIndex,
} from '@repo/content/schemas'

import { toJsonFileChange } from './fixture-helpers'
import {
  assertNotReferenced,
  deleteDirChanges,
  htmlFileChange,
  pendingPressMove,
  pressRichTextHtml,
  showSlugFor,
  findPreviousPublished,
  type PressPostDocLike,
  type RelationValue,
} from './press-records'
import {
  buildPressPostIndex,
  resolvePressPost,
  type ResolvedPressPost,
} from './save-press-article-as-pr'
import {
  createContentDeletePrBody,
  createContentDeleteSubject,
  createContentUpdatePrBody,
  createContentUpdateSubject,
  saveAsPullRequest,
  type SaveAsPullRequestResult,
  type SaveContentAsPullRequestInput,
} from './save-as-pr'

export interface PressEpisodeDocLike extends PressPostDocLike {
  show: RelationValue
  episodeNumber?: number | null
  channels?: Array<{ name: PressChannelName; url: string }> | null
  credits?: unknown
  transcript?: unknown
}

export const buildPressEpisodeChanges = (
  doc: PressEpisodeDocLike,
  show: string,
  resolved: ResolvedPressPost
): FileChange[] => {
  const dir = pressEpisodeDir(show, doc.slug)
  const credits = pressRichTextHtml(doc, 'credits', resolved.media)
  const index: PressEpisodeIndex = pressEpisodeIndexSchema.parse({
    ...buildPressPostIndex(doc, resolved),
    show,
    ...(typeof doc.episodeNumber === 'number' && {
      episodeNumber: doc.episodeNumber,
    }),
    channels: (doc.channels ?? []).map(({ name, url }) => ({ name, url })),
    ...(credits && { credits }),
  })
  return [
    toJsonFileChange(`${dir}/${PRESS_POST_FILES.index}`, index),
    htmlFileChange(
      `${dir}/${PRESS_POST_FILES.body}`,
      pressRichTextHtml(doc, 'body', resolved.media)
    ),
    htmlFileChange(
      `${dir}/${PRESS_POST_FILES.transcript}`,
      pressRichTextHtml(doc, 'transcript', resolved.media)
    ),
  ]
}

const label = 'Press episode'

export const savePressEpisodeAsPullRequest = async ({
  doc,
  payload,
  req,
  editor,
}: SaveContentAsPullRequestInput<PressEpisodeDocLike>): Promise<SaveAsPullRequestResult> => {
  const show = await showSlugFor(payload, req, doc.show)
  const previous = await findPreviousPublished<typeof doc>(
    payload,
    req,
    'press-episodes',
    doc.id
  )
  const previousDir = previous
    ? pressEpisodeDir(
        await showSlugFor(payload, req, previous.show),
        previous.slug
      )
    : undefined
  const currentDir = pressEpisodeDir(show, doc.slug)
  if (previousDir && previousDir !== currentDir)
    await assertNotReferenced({
      payload,
      req,
      collection: 'press-episodes',
      id: doc.id,
      what: `The episode "${doc.title}"`,
    })
  const resolved = await resolvePressPost(payload, req, doc, [
    doc.summary,
    doc.body,
    doc.credits,
    doc.transcript,
  ])
  const move = await pendingPressMove({
    payload,
    req,
    list: 'press-episode',
    id: doc.id,
    currentDir,
    previousDir,
  })
  const subject = createContentUpdateSubject({
    scope: 'press-episode',
    slug: `${show}/${doc.slug}`,
  })
  const result = await saveAsPullRequest({
    contentType: 'press-episode',
    changes: [
      ...buildPressEpisodeChanges(doc, show, resolved),
      ...deleteDirChanges(move.oldDirs, true),
    ],
    pruneMissingDeletions: true,
    commitMessage: subject,
    prTitle: subject,
    prBody: createContentUpdatePrBody({
      displayName: doc.title,
      contentLabel: label,
      details: [
        `- updates: \`${currentDir}/${PRESS_POST_FILES.index}\``,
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

export const deletePressEpisodeAsPullRequest = async ({
  doc,
  payload,
  req,
  editor,
}: SaveContentAsPullRequestInput<PressEpisodeDocLike>): Promise<SaveAsPullRequestResult> => {
  await assertNotReferenced({
    payload,
    req,
    collection: 'press-episodes',
    id: doc.id,
    what: `The episode "${doc.title}"`,
  })
  const dir = pressEpisodeDir(
    await showSlugFor(payload, req, doc.show),
    doc.slug
  )
  const subject = createContentDeleteSubject({
    scope: 'press-episode',
    slug: doc.slug,
  })
  return saveAsPullRequest({
    contentType: 'press-episode',
    changes: deleteDirChanges([dir], true),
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
