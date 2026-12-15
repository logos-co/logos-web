import { MediaFragmentNavigation } from '../components/media-fragment-navigation'
import type { MediaImageResolver } from '../types'

import { PodcastBody } from './podcast-body'
import { PodcastFooter } from './podcast-footer'
import { PodcastHero } from './podcast-hero'
import type { PodcastBreadcrumbProps, PodcastDetailSectionProps } from './types'

interface PodcastDetailPageProps
  extends PodcastDetailSectionProps, PodcastBreadcrumbProps {
  canonicalUrl: string
  resolveImages?: MediaImageResolver
}

const keepImages: MediaImageResolver = (post) => post

export function PodcastDetailPage({
  breadcrumbs,
  canonicalUrl,
  copy,
  podcast: source,
  resolveImages = keepImages,
}: PodcastDetailPageProps) {
  const podcast = resolveImages(source)
  return (
    <div
      data-media-anchor-prefix={podcast.mediaAnchorPrefix}
      className="media-detail-page bg-accent-tan pb-20 pt-10 text-brand-dark-green lg:pt-[52px]"
    >
      <MediaFragmentNavigation prefix={podcast.mediaAnchorPrefix} />
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 px-4 pb-24 md:grid-cols-[repeat(12,minmax(0,1fr))] md:gap-4 lg:grid-cols-[repeat(16,minmax(0,1fr))] lg:px-0">
        <article className="flex min-w-0 max-w-[696px] flex-col md:col-span-8 md:col-start-3 lg:col-start-5">
          <PodcastHero
            breadcrumbs={breadcrumbs}
            canonicalUrl={canonicalUrl}
            copy={copy}
            podcast={podcast}
          />
          <PodcastBody copy={copy} podcast={podcast} />
          <PodcastFooter copy={copy} podcast={podcast} />
        </article>
      </div>
    </div>
  )
}
