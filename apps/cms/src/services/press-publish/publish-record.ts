import type { BranchSyncResult } from '@repo/content/github'
import type { Payload, TypedUser } from 'payload'

import type { MergeContentPullRequestResult } from '../content-workflow/merge-pr'
import { getPromotionMessage } from '../content-workflow/promotion-messages'
import { getEditorErrorMessage, logWorkflowError } from '../github-errors'
import { isAdminUser } from '../production-access'
import type { PublishEnvironment } from '../site-publish/environments'
import type { PublishProvider } from '../site-publish/provider'
import type { PressNotifier } from './discord'
import type {
  PressPublishCollection,
  PressPublishRecord,
  PressRecordRelation,
} from './records'

export type PressPublishTarget = 'staging' | 'live'
export type PressPublishAction = 'publish' | 'retract'

export type PressPublishStepKey =
  | 'unpublish'
  | 'relations'
  | 'merge'
  | 'staging-build'
  | 'promote'
  | 'live-build'
  | 'notify'

export interface PressPublishStep {
  key: PressPublishStepKey
  status: 'done' | 'skipped' | 'failed'
  message: string
  url?: string
}

export interface PressPublishResult {
  ok: boolean
  alreadyLive?: boolean
  steps: PressPublishStep[]
  error?: string
}

export interface PressPublishInput {
  payload: Payload
  user: TypedUser
  collection: PressPublishCollection
  id: string | number
  target: PressPublishTarget
  action: PressPublishAction
}

interface OpenChangeRequest {
  pullRequestNumber: number
  commitSha: string
}

export interface PressPublishDependencies {
  provider: PublishProvider
  branches: () => { staging: string; production: string }
  loadRecord: (
    payload: Payload,
    collection: PressPublishCollection,
    id: string | number
  ) => Promise<PressPublishRecord>
  unpublish: (input: PressPublishInput) => Promise<OpenChangeRequest | null>
  findOpenChangeRequest: (
    payload: Payload,
    targetPath: string
  ) => Promise<OpenChangeRequest | null>
  mergeContentPullRequest: (input: {
    payload: Payload
    user: { id: number }
    pullRequestNumber: number
    headSha: string
  }) => Promise<MergeContentPullRequestResult>
  readFile: (path: string, branch: string) => Promise<string | null>
  triggerPublish: (
    environment: PublishEnvironment
  ) => Promise<{ environment: PublishEnvironment; label: string }>
  productionAllowed: () => boolean
  pendingPromotion: () => Promise<{
    stagingSha: string
    contentOnly: boolean
    paths: string[]
  } | null>
  syncProductionToStaging: (options: {
    expectedStagingSha?: string
  }) => Promise<BranchSyncResult>
  awaitingLiveBuild: (payload: Payload, targetPath: string) => Promise<boolean>
  recordPromotion: (input: {
    payload: Payload
    userId: number
  }) => Promise<void>
  recordProductionPublish: (input: {
    payload: Payload
    userId: number
  }) => Promise<void>
  notify: PressNotifier
}

export const LIVE_DISABLED_MESSAGE =
  'Live publishing is disabled on this CMS instance.'
export const OTHER_CHANGES_MESSAGE =
  'Other changes are waiting on staging, and only an admin can release them to live. Ask an admin to finish this for you.'
const CMS_UPLOAD_DIR = 'apps/web/public/cms/uploads/'

class StepFailure extends Error {}

const listSlugs = (text: string | null): Set<string> => {
  if (text === null) return new Set()
  try {
    const parsed: unknown = JSON.parse(text)
    const items =
      typeof parsed === 'object' && parsed !== null && 'items' in parsed
        ? parsed.items
        : null
    return new Set(
      Array.isArray(items)
        ? items.flatMap((item: unknown) =>
            typeof item === 'object' &&
            item !== null &&
            'slug' in item &&
            typeof item.slug === 'string'
              ? [item.slug]
              : []
          )
        : []
    )
  } catch {
    return new Set()
  }
}

const relationNoun = (relation: PressRecordRelation, count = 2) =>
  relation.kind === 'authors'
    ? count === 1
      ? 'author'
      : 'authors'
    : count === 1
      ? 'tag'
      : 'tags'

const plain = (error: unknown, fallback: string): string =>
  error instanceof StepFailure
    ? error.message
    : getEditorErrorMessage(error, fallback, 'press-publish')

export const createPressPublish =
  (dependencies: PressPublishDependencies) =>
  async (input: PressPublishInput): Promise<PressPublishResult> => {
    const steps: PressPublishStep[] = []
    const userId = Number(input.user.id)
    const retract = input.action === 'retract'
    const branches = dependencies.branches()
    let current: PressPublishStepKey = retract ? 'unpublish' : 'merge'
    const step = (
      key: PressPublishStepKey,
      status: PressPublishStep['status'],
      message: string,
      url?: string
    ) => {
      steps.push({ key, status, message, ...(url && { url }) })
    }
    const checkFiles = async (
      record: PressPublishRecord,
      branch: string,
      where: string
    ) => {
      const paths = retract ? record.files : [record.targetPath]
      const found = await Promise.all(
        paths.map((path) => dependencies.readFile(path, branch))
      )
      if (!retract && found[0] === null)
        throw new StepFailure(
          `The ${where} branch does not have this record yet. Click Publish changes to open a new PR, then try again.`
        )
      if (retract && found.some((file) => file !== null))
        throw new StepFailure(
          `The ${where} branch still has files for this record. Click Unpublish to open a PR that removes them, then try again.`
        )
    }
    const checkRelations = async (
      record: PressPublishRecord,
      branch: string,
      where: string
    ) => {
      for (const relation of record.relations) {
        const known = listSlugs(
          await dependencies.readFile(relation.path, branch)
        )
        const missing = relation.slugs.filter((slug) => !known.has(slug))
        if (missing.length)
          throw new StepFailure(
            `The ${where} branch is missing the ${relationNoun(relation, missing.length)} ${missing.join(', ')} that this record uses. Open each one, save it, then publish this record again.`
          )
      }
    }

    try {
      if (input.target === 'live' && !dependencies.productionAllowed())
        throw new StepFailure(LIVE_DISABLED_MESSAGE)
      if (input.target === 'live' && dependencies.provider !== 'vercel')
        throw new StepFailure(
          'Publishing live from a record needs the Vercel provider. Use the Site publish dashboard instead.'
        )
      let record = await dependencies.loadRecord(
        input.payload,
        input.collection,
        input.id
      )
      let removal: OpenChangeRequest | null | undefined
      if (retract) {
        if (record.published) {
          removal = await dependencies.unpublish(input)
          record = { ...record, published: false }
          step(
            'unpublish',
            'done',
            removal
              ? 'Moved the record back to draft and opened a PR that removes its files.'
              : 'Moved the record back to draft. Its files were already gone.'
          )
        } else {
          step('unpublish', 'skipped', 'The record is already a draft.')
        }
      } else if (!record.published) {
        throw new StepFailure(
          'This record is a draft. Click Publish changes first.'
        )
      }

      if (!retract && record.relations.length) {
        current = 'relations'
        const merged: string[] = []
        for (const relation of record.relations) {
          const pending = await dependencies.findOpenChangeRequest(
            input.payload,
            relation.path
          )
          if (!pending) continue
          try {
            const result = await dependencies.mergeContentPullRequest({
              payload: input.payload,
              user: { id: userId },
              pullRequestNumber: pending.pullRequestNumber,
              headSha: pending.commitSha,
            })
            merged.push(`${relation.kind} (PR #${result.pullRequestNumber})`)
          } catch (error) {
            logWorkflowError('press-publish relations', error)
            throw new StepFailure(
              `The ${relation.kind} list has a saved change that could not be published, so this record was not published either. ${plain(error, 'GitHub refused it.')} Ask an admin to review it in Content Change Requests, then try again.`
            )
          }
        }
        await checkRelations(record, branches.staging, 'staging')
        step(
          'relations',
          merged.length ? 'done' : 'skipped',
          merged.length
            ? `Merged the ${merged.join(' and ')} changes into ${branches.staging}.`
            : 'No open authors or tags changes for this record.'
        )
      }

      current = 'merge'
      const open =
        removal !== undefined
          ? removal
          : await dependencies.findOpenChangeRequest(
              input.payload,
              record.targetPath
            )
      if (open) {
        const merged = await dependencies.mergeContentPullRequest({
          payload: input.payload,
          user: { id: userId },
          pullRequestNumber: open.pullRequestNumber,
          headSha: open.commitSha,
        })
        step(
          'merge',
          'done',
          `Merged PR #${merged.pullRequestNumber} into ${branches.staging}.`,
          merged.pullRequestUrl
        )
      } else {
        step(
          'merge',
          'skipped',
          `No open PR for this record, so nothing to merge into ${branches.staging}.`
        )
      }
      await checkFiles(record, branches.staging, 'staging')

      if (input.target === 'staging') {
        current = 'staging-build'
        const build = await dependencies.triggerPublish('dev')
        step('staging-build', 'done', `Requested a ${build.label} build.`)
        return { ok: true, steps }
      }

      current = 'promote'
      let expectedStagingSha: string | undefined
      if (!isAdminUser(input.user)) {
        const pending = await dependencies.pendingPromotion()
        if (pending) {
          const own = new Set([
            ...record.files,
            ...(retract ? [] : record.relations.map(({ path }) => path)),
          ])
          if (
            !pending.contentOnly ||
            pending.paths.some(
              (path) =>
                !own.has(path) &&
                !path.startsWith(CMS_UPLOAD_DIR) &&
                !record.oldDirs.some((dir) => path.startsWith(`${dir}/`))
            )
          )
            throw new StepFailure(OTHER_CHANGES_MESSAGE)
          expectedStagingSha = pending.stagingSha
        }
      }
      const sync = await dependencies.syncProductionToStaging({
        expectedStagingSha,
      })
      if (sync.updated) {
        await dependencies
          .recordPromotion({ payload: input.payload, userId })
          .catch((error: unknown) =>
            logWorkflowError('press-publish promotion audit', error)
          )
      }
      const promotionMessage = getPromotionMessage(sync.promotion)
      if (promotionMessage) throw new StepFailure(promotionMessage)
      if (sync.decision.kind === 'blocked')
        throw new StepFailure(sync.decision.reason)
      step(
        'promote',
        sync.updated ? 'done' : 'skipped',
        sync.updated
          ? `Moved ${branches.production} up to ${branches.staging}.`
          : `${branches.production} already matches ${branches.staging}.`,
        sync.links.productionBranchUrl
      )
      await checkFiles(record, branches.production, 'production')
      if (!retract)
        await checkRelations(record, branches.production, 'production')

      if (
        !sync.updated &&
        !(await dependencies.awaitingLiveBuild(
          input.payload,
          record.targetPath
        ))
      ) {
        step(
          'live-build',
          'skipped',
          retract
            ? `Already removed from live: ${branches.production} no longer has this record, so no build or Discord message is needed.`
            : `Already live: ${branches.production} already has this version, so no build or Discord message is needed.`
        )
        return { ok: true, alreadyLive: true, steps }
      }

      current = 'live-build'
      const build = await dependencies.triggerPublish('production')
      await dependencies
        .recordProductionPublish({ payload: input.payload, userId })
        .catch((error: unknown) =>
          logWorkflowError('press-publish audit', error)
        )
      step('live-build', 'done', `Requested a ${build.label} build.`)

      current = 'notify'
      try {
        const sent = await dependencies.notify(
          retract ? 'unpublished' : 'published',
          record
        )
        step(
          'notify',
          sent === 'sent' ? 'done' : 'skipped',
          sent === 'sent'
            ? 'Posted to Discord.'
            : 'Discord notifications are not set up.'
        )
      } catch (error) {
        logWorkflowError('press-publish discord', error)
        step(
          'notify',
          'failed',
          plain(error, 'Discord did not accept the message.')
        )
      }
      return { ok: true, steps }
    } catch (error) {
      if (!(error instanceof StepFailure))
        logWorkflowError(`press-publish ${current}`, error)
      const message = plain(
        error,
        'GitHub did not complete this step. Try again.'
      )
      step(current, 'failed', message)
      return { ok: false, steps, error: message }
    }
  }
