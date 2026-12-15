import type { MediaRoutes } from '../../types'

export const TEST_ROUTES: MediaRoutes = {
  media: '/media',
  mediaArticle: (slug) => `/media/article/${slug}`,
  mediaPodcast: (showSlug, slug) => `/media/podcasts/${showSlug}/${slug}`,
  mediaPodcasts: '/media/podcasts',
  logosBroadcastNetwork: '/logos-broadcast-network',
}
