import { getGithubPublishClient } from './github'
import { createLoadPublishStatus } from './load-publish-status'
import { createTriggerPublish } from './trigger-publish'
import { getPayload } from 'payload'
import { SITE_PUBLISH_PROVIDER } from './provider'
import { buildPublishStatus } from './publish-status'
import {
  dispatchVercelPublish,
  listVercelRuns,
  loadVercelHooks,
} from './vercel'
import {
  createPublishReservations,
  withPublishReservation,
  type PublishReservations,
} from './reservations'

export { isPublishEnvironment } from './environments'
export { PublishBlockedError } from './trigger-publish'

const loadGithubStatus = createLoadPublishStatus({
  listRuns: (environment) => getGithubPublishClient().listRuns(environment),
})
const getCmsPayload = async () => {
  const { default: config } = await import('@payload-config')
  return getPayload({ config })
}
const getReservations = async (): Promise<PublishReservations> =>
  createPublishReservations((await getCmsPayload()).db)

const loadVercelStatus = async () => {
  const payload = await getCmsPayload()
  const [hooks, dev, production] = await Promise.all([
    loadVercelHooks(payload),
    listVercelRuns('dev'),
    listVercelRuns('production'),
  ])
  return {
    fetchedAt: new Date().toISOString(),
    status: buildPublishStatus({ dev, production }, 'vercel', {
      dev: Boolean(hooks.dev),
      production: Boolean(hooks.production),
    }),
  }
}
const loadProviderStatus =
  SITE_PUBLISH_PROVIDER === 'vercel' ? loadVercelStatus : loadGithubStatus

const reservations: PublishReservations = {
  acquire: async (...args) => (await getReservations()).acquire(...args),
  read: async () => (await getReservations()).read(),
  release: async (token) => (await getReservations()).release(token),
}
export const loadPublishStatus = withPublishReservation(
  loadProviderStatus,
  reservations,
  SITE_PUBLISH_PROVIDER
)
export const triggerPublish = createTriggerPublish(
  {
    dispatch: async (environment, previewBuild) => {
      if (SITE_PUBLISH_PROVIDER === 'vercel') {
        const payload = await getCmsPayload()
        const hooks = await loadVercelHooks(payload)
        await dispatchVercelPublish(
          hooks[environment],
          payload.config.secret,
          environment
        )
        return
      }
      await getGithubPublishClient().dispatch(environment, previewBuild)
    },
    loadStatus: loadProviderStatus,
    reservations,
  },
  SITE_PUBLISH_PROVIDER
)
