'use client'

import { useLivePreview } from '@payloadcms/live-preview-react'
import {
  ArticleDetailPage,
  MediaRendererProvider,
  PodcastDetailPage,
  PodcastPlayerProvider,
  type MediaLinkProps,
  type MediaRenderer,
} from '@repo/media'
import type { MediaImageResolver } from '@repo/media'
import { useEffect, useMemo, useState } from 'react'

import {
  previewPressArticle,
  previewPressEpisode,
} from '@/app/(frontend)/preview/actions'
import type {
  PressArticlePreview,
  PressEpisodePreview,
} from '@/services/press/preview'
import { withUploadImages } from '@/services/press/preview-html'
import { PRESS_PREVIEW_ROUTES } from '@/services/press/preview-routes'

import type { PressPreviewCopy } from './copy'

type Doc = Record<string, unknown>

interface PreviewProps<T> {
  initialDoc: Doc
  initialPreview: T
  copy: PressPreviewCopy
  serverURL: string
  webURL: string
}

const FORUM_URL = 'https://forum.logos.co/'

const useRenderer = (webURL: string): MediaRenderer =>
  useMemo(() => {
    function Link({ children, className, href }: MediaLinkProps) {
      const external = !href.startsWith('#')
      return (
        <a
          href={href.startsWith('/') ? `${webURL}${href}` : href}
          className={className}
          {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
        >
          {children}
        </a>
      )
    }
    return { Link, routes: PRESS_PREVIEW_ROUTES, forumUrl: FORUM_URL }
  }, [webURL])

const useLivePost = <T,>(
  initialDoc: Doc,
  initialPreview: T,
  serverURL: string,
  render: (doc: Doc) => Promise<T>
): T => {
  const { data } = useLivePreview<Doc>({
    initialData: initialDoc,
    serverURL,
    depth: 0,
  })
  const [preview, setPreview] = useState(initialPreview)
  useEffect(() => {
    if (data === initialDoc) return
    let current = true
    render(data)
      .then((next) => {
        if (current) setPreview(next)
      })
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [data, initialDoc, render])
  return preview
}

const uploadImages =
  (images: Record<string, string>, serverURL: string): MediaImageResolver =>
  (post) =>
    withUploadImages(post, images, serverURL)

const crumbs = (copy: PressPreviewCopy, section: 'articles' | 'podcasts') => [
  { name: copy.breadcrumbs.media, path: PRESS_PREVIEW_ROUTES.media },
  {
    name: copy.breadcrumbs[section],
    path:
      section === 'articles'
        ? `${PRESS_PREVIEW_ROUTES.media}/articles`
        : PRESS_PREVIEW_ROUTES.mediaPodcasts,
  },
]

export function PressArticlePreviewPage({
  initialDoc,
  initialPreview,
  copy,
  serverURL,
  webURL,
}: PreviewProps<PressArticlePreview>) {
  const renderer = useRenderer(webURL)
  const { post, images, hideDuplicateHero } = useLivePost(
    initialDoc,
    initialPreview,
    serverURL,
    previewPressArticle
  )
  return (
    <MediaRendererProvider renderer={renderer}>
      <ArticleDetailPage
        article={post}
        breadcrumbs={crumbs(copy, 'articles')}
        copy={{
          ...copy.article,
          minRead: copy.article.minRead.replace(
            '{count}',
            String(post.readingTime)
          ),
        }}
        canonicalUrl={`${webURL}${PRESS_PREVIEW_ROUTES.mediaArticle(post.slug)}`}
        hideDuplicateHero={hideDuplicateHero}
        resolveImages={uploadImages(images, serverURL)}
      />
    </MediaRendererProvider>
  )
}

export function PressEpisodePreviewPage({
  initialDoc,
  initialPreview,
  copy,
  serverURL,
  webURL,
}: PreviewProps<PressEpisodePreview>) {
  const renderer = useRenderer(webURL)
  const { post, images } = useLivePost(
    initialDoc,
    initialPreview,
    serverURL,
    previewPressEpisode
  )
  return (
    <MediaRendererProvider renderer={renderer}>
      <PodcastPlayerProvider>
        <PodcastDetailPage
          podcast={post}
          breadcrumbs={crumbs(copy, 'podcasts')}
          copy={copy.podcast}
          canonicalUrl={`${webURL}${PRESS_PREVIEW_ROUTES.mediaPodcast(post.showSlug, post.slug)}`}
          resolveImages={uploadImages(images, serverURL)}
        />
      </PodcastPlayerProvider>
    </MediaRendererProvider>
  )
}
