'use client'

import { createContext, useContext, type ReactNode } from 'react'

import type { MediaLinkComponent, MediaRenderer, MediaRoute } from './types'

const MediaRendererContext = createContext<MediaRenderer | null>(null)

export function MediaRendererProvider({
  children,
  renderer,
}: {
  children: ReactNode
  renderer: MediaRenderer
}) {
  return (
    <MediaRendererContext.Provider value={renderer}>
      {children}
    </MediaRendererContext.Provider>
  )
}

export function useMediaRenderer(): MediaRenderer {
  const renderer = useContext(MediaRendererContext)
  if (!renderer) {
    throw new Error('Media components need a MediaRendererProvider')
  }
  return renderer
}

function routeHref(route: MediaRoute, renderer: MediaRenderer): string {
  if (typeof route === 'string') return route
  if (route.type === 'article') return renderer.routes.mediaArticle(route.slug)
  if (route.type === 'podcast') {
    return renderer.routes.mediaPodcast(route.showSlug, route.slug)
  }
  return renderer.routes.mediaPodcasts
}

export function MediaLink({
  children,
  className,
  to,
}: {
  children: ReactNode
  className?: string
  to: MediaRoute
}) {
  const renderer = useMediaRenderer()
  const Link: MediaLinkComponent = renderer.Link
  return (
    <Link href={routeHref(to, renderer)} className={className}>
      {children}
    </Link>
  )
}
