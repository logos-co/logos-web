import { getPayload } from 'payload'
import type { PublishEnvironment } from './environments'
import { getGithubPublishClient } from './github'
import { createLoadPublishStatus } from './load-publish-status'
import { SITE_PUBLISH_PROVIDER } from './provider'
import {
  createPublishReservations,
  withPublishReservation,
  type PublishReservations,
} from './reservations'
import { createTriggerPublish, PublishBlockedError } from './trigger-publish'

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

const loadInfraStatus = withPublishReservation(loadGithubStatus, reservations)
const triggerInfraPublish = createTriggerPublish({
  dispatch: (environment, previewBuild) =>
    getGithubPublishClient().dispatch(environment, previewBuild),
  loadStatus: loadGithubStatus,
  reservations,
})

const triggerVercelPublish = async (environment: PublishEnvironment) => {
  const { status } = await loadGithubStatus()
  if (!status[environment].canPublish)
    throw new PublishBlockedError(
      status[environment].blockedReason ?? 'Publishing is unavailable.'
    )
  await getGithubPublishClient().dispatch(environment)
  return { environment, label: status[environment].label }
}

export const loadPublishStatus =
  SITE_PUBLISH_PROVIDER === 'vercel' ? loadGithubStatus : loadInfraStatus
export const triggerPublish =
  SITE_PUBLISH_PROVIDER === 'vercel'
    ? triggerVercelPublish
    : triggerInfraPublish
