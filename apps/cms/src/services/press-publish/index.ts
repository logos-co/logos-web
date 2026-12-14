import {
  compareProductionToStaging,
  getGithubConfig,
  verifyContentDiff,
  loadGithubConfigFromEnv,
  readContentText,
  setGithubConfig,
} from '@repo/content/github'
import { getPayload } from 'payload'

import {
  UNPUBLISH_RECEIPT_CONTEXT,
  type UnpublishReceipt,
} from '@/collections/content-pr-hooks'

import { readCmsRuntimeEnv } from '@/config/env'

import { mergeContentPullRequest } from '../content-workflow/merge-pr'
import {
  recordProductionPublish,
  recordPromotion,
} from '../content-workflow/record-release'
import { syncProductionToStaging } from '../content-workflow/sync-production'
import { logWorkflowError } from '../github-errors'
import { isProductionActionsAllowed } from '../production-access'
import { triggerPublish } from '../site-publish'
import { SITE_PUBLISH_PROVIDER } from '../site-publish/provider'
import { createDiscordNotifier } from './discord'
import {
  createPressPublishGetHandler,
  createPressPublishPostHandler,
} from './handlers'
import { createPressPublish } from './publish-record'
import { loadPressRecord } from './records'

export const publishPressRecord = createPressPublish({
  provider: SITE_PUBLISH_PROVIDER,
  branches: () => {
    const { stagingBranch, productionBranch } = getGithubConfig()
    return { staging: stagingBranch, production: productionBranch }
  },
  loadRecord: loadPressRecord,
  unpublish: async ({ payload, user, collection, id }) => {
    const receipt: UnpublishReceipt = {}
    await payload.update({
      collection,
      id,
      data: { _status: 'draft' },
      depth: 0,
      overrideAccess: false,
      user,
      context: { [UNPUBLISH_RECEIPT_CONTEXT]: receipt },
    })
    if (receipt.pullRequest === undefined)
      throw new Error(
        'The record moved to draft, but the CMS could not confirm the PR that removes its files. Refresh and try again.'
      )
    return receipt.pullRequest
  },
  findOpenChangeRequest: async (payload, targetPath) => {
    const {
      docs: [open],
    } = await payload.find({
      collection: 'content-change-requests',
      depth: 0,
      limit: 1,
      sort: '-updatedAt',
      where: {
        targetPath: { equals: targetPath },
        status: { equals: 'open' },
      },
    })
    return open?.pullRequestNumber && open.commitSha
      ? { pullRequestNumber: open.pullRequestNumber, commitSha: open.commitSha }
      : null
  },
  awaitingLiveBuild: async (payload, targetPath) => {
    const { totalDocs } = await payload.count({
      collection: 'content-change-requests',
      where: {
        targetPath: { equals: targetPath },
        status: { equals: 'merged' },
        promotedAt: { exists: true },
        publishedAt: { exists: false },
      },
    })
    return totalDocs > 0
  },
  mergeContentPullRequest,
  readFile: readContentText,
  triggerPublish: (environment) => triggerPublish(environment),
  productionAllowed: () => isProductionActionsAllowed(),
  pendingPromotion: async () => {
    const comparison = await compareProductionToStaging()
    if (comparison.status === 'identical')
      return { stagingSha: comparison.stagingSha, contentOnly: true, paths: [] }
    if (comparison.status !== 'ahead') return null
    const paths = await verifyContentDiff({
      baseSha: comparison.productionSha,
      headSha: comparison.stagingSha,
    }).catch(() => null)
    return {
      stagingSha: comparison.stagingSha,
      contentOnly: paths !== null,
      paths: paths ?? [],
    }
  },
  syncProductionToStaging: ({ expectedStagingSha }) =>
    syncProductionToStaging({
      expectedStagingSha,
      onFastForwardRefused: (error) =>
        logWorkflowError('press-publish fast-forward refused', error),
    }),
  recordPromotion,
  recordProductionPublish,
  notify: (action, record) =>
    createDiscordNotifier({
      webhookUrl: readCmsRuntimeEnv().pressDiscordWebhookUrl,
    })(action, record),
})

const routeDependencies = {
  getPayload: async () => {
    const { default: config } = await import('@payload-config')
    return getPayload({ config })
  },
  configureGithub: () => setGithubConfig(loadGithubConfigFromEnv()),
  publish: publishPressRecord,
  productionAllowed: () => isProductionActionsAllowed(),
}

export const pressPublishGet = createPressPublishGetHandler(routeDependencies)
export const pressPublishPost = createPressPublishPostHandler(routeDependencies)
