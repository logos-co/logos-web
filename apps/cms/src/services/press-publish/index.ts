import {
  getGithubConfig,
  loadGithubConfigFromEnv,
  readContentText,
  setGithubConfig,
} from '@repo/content/github'
import { getPayload } from 'payload'

import { readCmsRuntimeEnv } from '@/config/env'

import { mergeContentPullRequest } from '../content-workflow/merge-pr'
import {
  recordProductionPublish,
  recordPromotion,
} from '../content-workflow/record-release'
import { syncProductionToStaging } from '../content-workflow/sync-production'
import { logWorkflowError } from '../github-errors'
import { triggerPublish } from '../site-publish'
import { SITE_PUBLISH_PROVIDER } from '../site-publish/provider'
import { createDiscordNotifier } from './discord'
import { createPressPublishPostHandler } from './handlers'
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
    await payload.update({
      collection,
      id,
      data: { _status: 'draft' },
      depth: 0,
      overrideAccess: false,
      user,
    })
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
  mergeContentPullRequest,
  readFile: readContentText,
  triggerPublish: (environment) => triggerPublish(environment),
  syncProductionToStaging: () =>
    syncProductionToStaging({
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

export const pressPublishPost = createPressPublishPostHandler({
  getPayload: async () => {
    const { default: config } = await import('@payload-config')
    return getPayload({ config })
  },
  configureGithub: () => setGithubConfig(loadGithubConfigFromEnv()),
  publish: publishPressRecord,
})
