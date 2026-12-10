import type { ComponentType, ReactNode } from 'react'

import type {
  BlogArticleDetail,
  BlogDiscussion,
  BlogPodcastDetail,
} from './content'

export interface MediaRoutes {
  media: string
  mediaArticle: (slug: string) => string
  mediaPodcast: (showSlug: string, slug: string) => string
  mediaPodcasts: string
  logosBroadcastNetwork: string
}

export type MediaRoute =
  | string
  | { type: 'article'; slug: string }
  | { type: 'podcast'; showSlug: string; slug: string }
  | { type: 'podcasts' }

export interface MediaLinkProps {
  children: ReactNode
  className?: string
  href: string
}

export type MediaLinkComponent = ComponentType<MediaLinkProps>

export type MediaDiscussionLoader = (
  topicId: number,
  signal: AbortSignal
) => Promise<BlogDiscussion | undefined>

export interface MediaRenderer {
  Link: MediaLinkComponent
  routes: MediaRoutes
  forumUrl: string
  refreshDiscussion?: MediaDiscussionLoader
}

export type MediaPost = BlogArticleDetail | BlogPodcastDetail

export type MediaImageResolver = <T extends MediaPost>(post: T) => T

export interface MediaBreadcrumbItem {
  name: string
  path: string
}

export interface MediaCountCopy {
  one: string
  other: string
}
