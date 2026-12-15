import {
  PRESS_AUTHORS_PATH,
  PRESS_TAGS_PATH,
  pressAuthorSchema,
  pressAuthorsFileSchema,
  pressTagSchema,
  pressTagsFileSchema,
} from '@repo/content/schemas'
import type { Payload, PayloadRequest } from 'payload'

import { toJsonFileChange } from './fixture-helpers'
import {
  assertNotReferenced,
  loadPressMedia,
  toPressImage,
  type RelationValue,
} from './press-records'
import { prepareResourceRename } from './resource-recovery'
import {
  createContentDeletePrBody,
  createContentDeleteSubject,
  createContentUpdatePrBody,
  createContentUpdateSubject,
  saveAsPullRequest,
  type SaveContentAsPullRequestInput,
} from './save-as-pr'

export interface PressAuthorDocLike {
  id: string | number
  slug: string
  name: string
  legacyId?: number | null
  avatar?: RelationValue
}

export type PressTagDocLike = Omit<PressAuthorDocLike, 'avatar'>

type PressListType = 'press-author' | 'press-tag'

const lists = {
  'press-author': {
    collection: 'press-authors',
    path: PRESS_AUTHORS_PATH,
    file: pressAuthorsFileSchema,
    label: 'Press author',
    async item(
      payload: Payload,
      req: PayloadRequest,
      doc: PressAuthorDocLike,
      slug: string
    ) {
      const media = await loadPressMedia(payload, req, [doc.avatar], [])
      return pressAuthorSchema.parse({
        slug,
        name: doc.name,
        ...(doc.legacyId && { legacyId: doc.legacyId }),
        avatar: toPressImage(doc, 'avatar', media),
      })
    },
  },
  'press-tag': {
    collection: 'press-tags',
    path: PRESS_TAGS_PATH,
    file: pressTagsFileSchema,
    label: 'Press tag',
    async item(
      _payload: Payload,
      _req: PayloadRequest,
      doc: PressTagDocLike,
      slug: string
    ) {
      return pressTagSchema.parse({
        slug,
        name: doc.name,
        ...(doc.legacyId && { legacyId: doc.legacyId }),
      })
    },
  },
} as const

const emptyList = { schemaVersion: 1, language: 'en', items: [] }

export function pressListSaver(
  type: PressListType,
  operation: 'upsert' | 'delete',
  save = saveAsPullRequest
) {
  return async ({
    doc,
    previousDoc,
    payload,
    req,
    editor,
  }: SaveContentAsPullRequestInput<PressAuthorDocLike>) => {
    const deleting = operation === 'delete'
    const list = lists[type]
    const subject = (
      deleting ? createContentDeleteSubject : createContentUpdateSubject
    )({ scope: type, slug: doc.slug })
    return save({
      payload,
      req,
      editor,
      contentType: type,
      resourceList: {
        path: list.path,
        async prepare(parent, activeReq) {
          const file = list.file.parse(parent ?? emptyList)
          const rename = await prepareResourceRename(activeReq, {
            list: type,
            id: doc.id,
            slugs: file.items.map((entry) => entry.slug),
            previous: previousDoc?.slug ?? doc.slug,
            requested: doc.slug,
            deleting,
          })
          const published = file.items.some(
            (entry) => entry.slug === rename.source
          )
          if (published && (deleting || rename.source !== rename.target))
            await assertNotReferenced({
              payload,
              req: activeReq,
              collection: list.collection,
              id: doc.id,
              what: `${list.label} "${rename.source}"`,
            })
          const slug = deleting ? rename.source : rename.target
          if (!deleting && rename.recovering)
            await payload.db.updateOne({
              collection: list.collection,
              id: doc.id,
              data: { slug },
              req: activeReq,
              returning: false,
            })
          const items = file.items.filter(
            (entry) => entry.slug !== slug && entry.slug !== rename.source
          )
          if (!deleting)
            items.push(await list.item(payload, activeReq, doc, slug))
          items.sort((a, b) => a.slug.localeCompare(b.slug))
          return {
            resource: { slug },
            clearRename: rename.clear,
            change: toJsonFileChange(
              list.path,
              list.file.parse({ ...file, items })
            ),
          }
        },
      },
      commitMessage: subject,
      prTitle: subject,
      draft: true,
      prBody: (deleting
        ? createContentDeletePrBody
        : createContentUpdatePrBody)({
        displayName: doc.name,
        contentLabel: list.label,
        details: [
          `- updates: \`${list.path}\``,
          `- ${deleting ? 'removes' : 'slug'}: \`${doc.slug}\``,
        ],
      }),
    })
  }
}

export const savePressAuthorAsPullRequest = pressListSaver(
  'press-author',
  'upsert'
)
export const deletePressAuthorAsPullRequest = pressListSaver(
  'press-author',
  'delete'
)
export const savePressTagAsPullRequest = pressListSaver('press-tag', 'upsert')
export const deletePressTagAsPullRequest = pressListSaver('press-tag', 'delete')
