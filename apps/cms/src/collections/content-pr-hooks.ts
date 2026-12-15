import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type Payload,
  type User,
} from 'payload'

import type {
  SaveAsPullRequestResult,
  SaveContentAsPullRequestInput,
  SavePrEditor,
} from '@/services/content-workflow'

import { PublishedResourceMirrorError } from '@/services/content-workflow/save-as-pr'
import { lockResourceRecord } from '@/services/content-workflow/content-transaction'

export const SKIP_CONTENT_PR_CONTEXT = 'skipContentPr'

type FindByIdCollection = Parameters<Payload['findByID']>[0]['collection']

interface CreateChangePullRequestHookInput<TDoc> {
  save: (
    input: SaveContentAsPullRequestInput<TDoc>
  ) => Promise<SaveAsPullRequestResult>
}

interface CreateDeletePullRequestHookInput<
  TDoc,
> extends CreateChangePullRequestHookInput<TDoc> {
  collection: FindByIdCollection
}

const getEditor = (user: User): SavePrEditor => ({
  email: typeof user.email === 'string' ? user.email : undefined,
  payloadUserId: user.id,
})

const shouldSkipContentPr = (context: Record<string, unknown>): boolean =>
  context[SKIP_CONTENT_PR_CONTEXT] === true

export const isPublishedContent = (doc: unknown): boolean => {
  if (typeof doc !== 'object' || doc === null || !('_status' in doc))
    return true
  const status = (doc as { _status: unknown })._status
  return status === undefined || status === null || status === 'published'
}

// Take the same record lock before an update locks the row or a deletion locks the list.
export const lockResourceBeforeChange: CollectionBeforeChangeHook = async ({
  collection,
  operation,
  originalDoc,
  req,
}) => {
  if (operation !== 'update') return
  await lockResourceRecord(req, collection.slug, originalDoc.id)
  // Bulk updates read their documents before taking record locks. Never use a
  // superseded snapshot to publish a rename or restore a failed edit.
  const current = await req.payload.db.findOne({
    collection: collection.slug,
    where: {
      id: { equals: originalDoc.id },
      updatedAt: { equals: originalDoc.updatedAt },
    },
    select: { id: true },
    req,
  })
  if (!current)
    throw new APIError(
      'This resource has changed. Refresh and retry.',
      409,
      undefined,
      true
    )
}

export const lockResourceBeforeDelete: CollectionBeforeDeleteHook = async ({
  collection,
  id,
  req,
}) => {
  await lockResourceRecord(req, collection.slug, id)
}

export const createChangePullRequestHook =
  <TDoc>({
    save,
  }: CreateChangePullRequestHookInput<TDoc>): CollectionAfterChangeHook =>
  async ({ context, doc, previousDoc, req }) => {
    if (shouldSkipContentPr(context) || !req.user || !isPublishedContent(doc))
      return doc

    const result = await save({
      doc: doc as TDoc,
      previousDoc: previousDoc as TDoc | undefined,
      payload: req.payload,
      req,
      editor: getEditor(req.user),
    })

    return result.resource ? { ...doc, ...result.resource } : doc
  }

export function createResourceChangePullRequestHook<TDoc>(
  input: CreateChangePullRequestHookInput<TDoc>
): CollectionAfterChangeHook {
  const publish = createChangePullRequestHook(input)
  return async (args) => {
    try {
      return await publish(args)
    } catch (error) {
      if (
        args.operation === 'update' &&
        !(error instanceof PublishedResourceMirrorError)
      ) {
        // Payload commits successful siblings even when an afterChange hook
        // fails. Restore this row under its record lock without firing hooks.
        const { id, ...data } = args.previousDoc
        await args.req.payload.db.updateOne({
          collection: args.collection.slug,
          id,
          data,
          req: args.req,
          returning: false,
        })
      }
      throw error
    }
  }
}

const hasStatus = (doc: unknown, status: 'draft' | 'published'): boolean =>
  typeof doc === 'object' &&
  doc !== null &&
  '_status' in doc &&
  (doc as { _status: unknown })._status === status

export const UNPUBLISH_RECEIPT_CONTEXT = 'unpublishReceipt'

export interface UnpublishReceipt {
  pullRequest?: { pullRequestNumber: number; commitSha: string } | null
}

const isUnpublishReceipt = (value: unknown): value is UnpublishReceipt =>
  typeof value === 'object' && value !== null

const publishedRowKey = (collection: string, id: unknown): string =>
  `publishedRow:${collection}:${String(id)}`

export const createUnpublishPullRequestHooks = <TDoc>({
  collection,
  save,
}: CreateDeletePullRequestHookInput<TDoc>): {
  beforeChange: CollectionBeforeChangeHook
  afterChange: CollectionAfterChangeHook
} => ({
  beforeChange: async ({ context, data, operation, originalDoc, req }) => {
    if (
      operation !== 'update' ||
      shouldSkipContentPr(context) ||
      !req.user ||
      !originalDoc ||
      data._status !== 'draft'
    )
      return data
    const stored: unknown = await req.payload.db.findOne({
      collection,
      where: { id: { equals: originalDoc.id } },
      req,
    })
    if (hasStatus(stored, 'published'))
      context[publishedRowKey(collection, originalDoc.id)] = stored
    return data
  },
  afterChange: async ({ context, doc, req }) => {
    const key = publishedRowKey(collection, (doc as { id: unknown }).id)
    const published = context[key]
    if (!published || !req.user) return doc
    delete context[key]
    const stored = await req.payload.db.findOne({
      collection,
      where: { id: { equals: (doc as { id: string | number }).id } },
      select: { _status: true },
      req,
    })
    if (!hasStatus(stored, 'draft')) return doc

    const result = await save({
      doc: published as TDoc,
      payload: req.payload,
      req,
      editor: getEditor(req.user),
    })
    const receipt = context[UNPUBLISH_RECEIPT_CONTEXT]
    if (isUnpublishReceipt(receipt))
      receipt.pullRequest = result.unchanged
        ? null
        : {
            pullRequestNumber: result.pullRequestNumber,
            commitSha: result.commitSha,
          }
    return doc
  },
})

export const createDeletePullRequestHook =
  <TDoc>({
    collection,
    save,
  }: CreateDeletePullRequestHookInput<TDoc>): CollectionBeforeDeleteHook =>
  async ({ context, id, req }) => {
    if (shouldSkipContentPr(context) || !req.user) return

    const doc = (await req.payload.findByID({
      collection,
      id,
      req,
      depth: 0,
    })) as TDoc
    if (!isPublishedContent(doc)) return

    await save({
      doc,
      payload: req.payload,
      req,
      editor: getEditor(req.user),
    })
  }
