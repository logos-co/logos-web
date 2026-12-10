'use client'

import type { ReactNode } from 'react'

import {
  MediaRendererProvider as RendererProvider,
  type MediaDiscussionLoader,
  type MediaRenderer,
} from '@repo/media'

import { EXTERNAL_URLS, ROUTES } from '@/constants/routes'
import { Link } from '@/i18n/navigation'
import { fetchDiscourseTopic } from '@/lib/discourse-topic'
import { logger } from '@/lib/logger'

const refreshDiscussion: MediaDiscussionLoader = (topicId, signal) =>
  fetchDiscourseTopic(topicId, { signal }).catch((error: unknown) => {
    if (!signal.aborted) {
      logger.debug('Live discussion refresh failed', { topicId, error })
    }
    return undefined
  })

/**
 * forum.logos.co only answers CORS for logos.co and its preview deployments,
 * so a localhost request always fails with a console error.
 */
const renderer: MediaRenderer = {
  Link,
  routes: ROUTES,
  forumUrl: EXTERNAL_URLS.forum,
  refreshDiscussion:
    process.env.NODE_ENV === 'production' ? refreshDiscussion : undefined,
}

export function MediaRendererProvider({ children }: { children: ReactNode }) {
  return <RendererProvider renderer={renderer}>{children}</RendererProvider>
}
