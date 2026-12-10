import { getPayload } from 'payload'
import { readCmsRuntimeEnv } from '@/config/env'
import type { PublishEnvironment } from './environments'
import { getGithubPublishClient } from './github'
import { createLoadPublishStatus } from './load-publish-status'
import { SITE_PUBLISH_PROVIDER } from './provider'
import {
  createPublishReservations,
  withPublishReservation,
  type PublishReservations,
} from './reservations'
import { createTriggerPublish } from './trigger-publish'

export { isPublishEnvironment } from './environments'
export { PublishBlockedError } from './trigger-publish'

const loadGithubStatus = createLoadPublishStatus(
  { listRuns: (environment) => getGithubPublishClient().listRuns(environment) },
  SITE_PUBLISH_PROVIDER
)
const getReservations = async (): Promise<PublishReservations> => {
  const { default: config } = await import('@payload-config')
  const payload = await getPayload({ config })
  return createPublishReservations(payload.db)
}
const reservations: PublishReservations = {
  acquire: async (...args) => (await getReservations()).acquire(...args),
  read: async () => (await getReservations()).read(),
  release: async (token) => (await getReservations()).release(token),
}

const dispatch = async (
  environment: PublishEnvironment,
  previewBuild?: number
): Promise<void> => {
  if (readCmsRuntimeEnv().siteBuildDispatchStubbed) {
    console.info(
      `[site-publish] SITE_PUBLISH_DISPATCH_STUB is set: skipped the ${environment} build request`
    )
    return
  }
  await getGithubPublishClient().dispatch(environment, previewBuild)
}

export const loadPublishStatus = withPublishReservation(
  loadGithubStatus,
  reservations,
  SITE_PUBLISH_PROVIDER
)
export const triggerPublish = createTriggerPublish({
  dispatch,
  loadStatus: loadGithubStatus,
  provider: SITE_PUBLISH_PROVIDER,
  reservations,
})
