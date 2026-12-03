import { getPayload } from 'payload'

import { loadPublishStatus, triggerPublish } from '@/services/site-publish'
import { SITE_PUBLISH_PROVIDER } from '@/services/site-publish/provider'
import { createSitePublishHandlers } from '@/services/site-publish/handlers'

const handlers = createSitePublishHandlers(
  {
    authenticate: async (headers) => {
      const { default: config } = await import('@payload-config')
      const payload = await getPayload({ config })
      const { user } = await payload.auth({ headers })
      return Boolean(user)
    },
    loadPublishStatus,
    triggerPublish,
  },
  SITE_PUBLISH_PROVIDER
)

export const GET = handlers.GET
export const POST = handlers.POST
