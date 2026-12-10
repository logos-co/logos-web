import { getPayload } from 'payload'

import { recordProductionPublish } from '@/services/content-workflow/record-release'

import { readUserRole } from '@/services/production-access'
import { loadPublishStatus, triggerPublish } from '@/services/site-publish'
import { SITE_PUBLISH_PROVIDER } from '@/services/site-publish/provider'
import { createSitePublishHandlers } from '@/services/site-publish/handlers'

const loadPayload = async () => {
  const { default: config } = await import('@payload-config')
  return getPayload({ config })
}

const handlers = createSitePublishHandlers(
  {
    authenticate: async (headers) => {
      const { user } = await (await loadPayload()).auth({ headers })
      return user ? { id: Number(user.id), role: readUserRole(user) } : null
    },
    loadPublishStatus,
    recordProductionPublish: async (userId) =>
      recordProductionPublish({ payload: await loadPayload(), userId }),
    triggerPublish,
  },
  SITE_PUBLISH_PROVIDER
)

export const GET = handlers.GET
export const POST = handlers.POST
