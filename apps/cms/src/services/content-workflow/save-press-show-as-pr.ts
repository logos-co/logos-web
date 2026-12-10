import {
  getBranchSha,
  getGithubConfig,
  listContentFiles,
  readContentJson,
  type FileChange,
} from '@repo/content/github'
import {
  PRESS_CONTENT_DIR,
  PRESS_POST_FILES,
  pressEpisodeIndexSchema,
  pressShowPath,
  pressShowSchema,
  type PressShow,
} from '@repo/content/schemas'
import type { Payload, PayloadRequest } from 'payload'

import { toJsonFileChange } from './fixture-helpers'
import {
  assertNotReferenced,
  loadPressMedia,
  pressRichTextHtml,
  slugsById,
  toPressImage,
  findPreviousPublished,
  type RelationValue,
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

export interface PressShowDocLike {
  id: string | number
  _status?: 'draft' | 'published' | null
  slug: string
  title: string
  legacyId?: number | null
  description?: unknown
  logo?: RelationValue
  hosts?: RelationValue[] | null
  pressHtmlSources?: unknown
}

export const buildPressShowChange = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: PressShowDocLike
): Promise<FileChange> => {
  const [hosts, media] = await Promise.all([
    slugsById(payload, req, 'press-authors', doc.hosts),
    loadPressMedia(payload, req, [doc.logo], [doc.description]),
  ])
  const show: PressShow = pressShowSchema.parse({
    schemaVersion: 1,
    ...(doc.legacyId && { legacyId: doc.legacyId }),
    slug: doc.slug,
    title: doc.title,
    description: pressRichTextHtml(doc, 'description', media),
    logo: toPressImage(doc, 'logo', media),
    hosts,
  })
  return toJsonFileChange(pressShowPath(doc.slug), show)
}

const podcastsDir = (show: string) => `${PRESS_CONTENT_DIR}/podcasts/${show}/`

export const moveShowEpisodes = async (
  from: string,
  to: string
): Promise<FileChange[]> => {
  const base = await getBranchSha(getGithubConfig().prBaseBranch)
  const files = await listContentFiles(podcastsDir(from), base)
  const changes: FileChange[] = []
  for (const [path, blobSha] of files) {
    const target = podcastsDir(to) + path.slice(podcastsDir(from).length)
    changes.push({ path, deleted: true })
    if (path.endsWith(`/${PRESS_POST_FILES.index}`)) {
      const index = pressEpisodeIndexSchema.parse(
        await readContentJson(path, base)
      )
      changes.push(toJsonFileChange(target, { ...index, show: to }))
    } else {
      changes.push({ path: target, blobSha })
    }
  }
  return changes
}

const assertEpisodesUnreferenced = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  doc: PressShowDocLike
) => {
  const { docs } = await payload.find({
    collection: 'press-episodes',
    req,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    where: { show: { equals: doc.id } },
  })
  for (const episode of docs)
    await assertNotReferenced({
      payload,
      req,
      collection: 'press-episodes',
      id: episode.id,
      what: `The episode "${episode.title}" of this show`,
    })
}

const label = 'Press show'

export const savePressShowAsPullRequest = async ({
  doc,
  payload,
  req,
  editor,
}: SaveContentAsPullRequestInput<PressShowDocLike>): Promise<SaveAsPullRequestResult> => {
  const previous = await findPreviousPublished<typeof doc>(
    payload,
    req,
    'press-shows',
    doc.id
  )
  const renamed = previous !== undefined && previous.slug !== doc.slug
  if (renamed) await assertEpisodesUnreferenced(payload, req, doc)
  const moves = renamed ? await moveShowEpisodes(previous.slug, doc.slug) : []
  const subject = createContentUpdateSubject({
    scope: 'press-show',
    slug: doc.slug,
  })
  return saveAsPullRequest({
    contentType: 'press-show',
    changes: [
      await buildPressShowChange(payload, req, doc),
      ...(renamed
        ? [{ path: pressShowPath(previous.slug), deleted: true as const }]
        : []),
      ...moves,
    ],
    pruneMissingDeletions: true,
    commitMessage: subject,
    prTitle: subject,
    prBody: createContentUpdatePrBody({
      displayName: doc.title,
      contentLabel: label,
      details: [
        `- updates: \`${pressShowPath(doc.slug)}\``,
        ...(renamed
          ? [
              `- renames from: \`${previous.slug}\``,
              `- moves: \`${podcastsDir(previous.slug)}\` to \`${podcastsDir(doc.slug)}\``,
            ]
          : []),
      ],
    }),
    draft: true,
    editor,
    payload,
    req,
  })
}

export const deletePressShowAsPullRequest = async ({
  doc,
  payload,
  req,
  editor,
}: SaveContentAsPullRequestInput<PressShowDocLike>): Promise<SaveAsPullRequestResult> => {
  const { totalDocs } = await payload.count({
    collection: 'press-episodes',
    req,
    overrideAccess: true,
    where: { show: { equals: doc.id } },
  })
  if (totalDocs > 0)
    throw new Error(
      `Delete or move the ${totalDocs} episodes of "${doc.title}" before deleting the show.`
    )
  const subject = createContentDeleteSubject({
    scope: 'press-show',
    slug: doc.slug,
  })
  return saveAsPullRequest({
    contentType: 'press-show',
    changes: [{ path: pressShowPath(doc.slug), deleted: true }],
    pruneMissingDeletions: true,
    commitMessage: subject,
    prTitle: subject,
    prBody: createContentDeletePrBody({
      displayName: doc.title,
      contentLabel: label,
      details: [`- deletes: \`${pressShowPath(doc.slug)}\``],
    }),
    draft: true,
    editor,
    payload,
    req,
  })
}
