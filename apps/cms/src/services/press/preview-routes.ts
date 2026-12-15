import type { MediaRoutes } from '@repo/media/content'

export const PRESS_PREVIEW_ROUTES: MediaRoutes = {
  media: '/media',
  mediaArticle: (slug) => `/media/article/${slug}`,
  mediaPodcast: (showSlug, slug) => `/media/podcasts/${showSlug}/${slug}`,
  mediaPodcasts: '/media/podcasts',
  logosBroadcastNetwork: '/logos-broadcast-network',
}
