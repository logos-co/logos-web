import { getPayload } from 'payload'
import type { PublishEnvironment } from './environments'
import { getGithubPublishClient } from './github'
import { createLoadPublishStatus } from './load-publish-status'
import { SITE_PUBLISH_PROVIDER } from './provider'
import { buildPublishStatus } from './publish-status'
import {
  createPublishReservations,
  withPublishReservation,
  type PublishReservations,
} from './reservations'
import { createTriggerPublish } from './trigger-publish'
import { dispatchVercelPublish, loadVercelHooks } from './vercel'

export { isPublishEnvironment } from './environments'
export { PublishBlockedError } from './trigger-publish'

const loadGithubStatus = createLoadPublishStatus({
  listRuns: (environment) => getGithubPublishClient().listRuns(environment),
})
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

const vercelPublishStatus = (
  hooks: Awaited<ReturnType<typeof loadVercelHooks>>
) =>
  buildPublishStatus({ dev: [], production: [] }, 'vercel', {
    dev: Boolean(hooks.dev),
    production: Boolean(hooks.production),
  })

const loadVercelStatus = async () => ({
  fetchedAt: new Date().toISOString(),
  status: vercelPublishStatus(await loadVercelHooks()),
})

const triggerVercelPublish = async (environment: PublishEnvironment) => {
  const hooks = await loadVercelHooks()
  await dispatchVercelPublish(hooks[environment])
  return { environment, label: vercelPublishStatus(hooks)[environment].label }
}

export const loadPublishStatus =
  SITE_PUBLISH_PROVIDER === 'vercel' ? loadVercelStatus : loadInfraStatus
export const triggerPublish =
  SITE_PUBLISH_PROVIDER === 'vercel'
    ? triggerVercelPublish
    : triggerInfraPublish
