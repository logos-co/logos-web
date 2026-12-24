import siteConfig from '@/constants/site-config'
import { env } from '@/lib/env'
import { faviconIcons } from '@/lib/favicon'
import type { Metadata } from 'next'

import siteSettings from '../../../content/site/en/settings.json'

type DefaultMetadataProps = {
  locale: string
  noindex?: boolean
  title?: string
  description?: string
  keywords?: string[]
  path?: string
  image?: {
    url: string
    width?: number
    height?: number
    alt?: string
  } | null
  openGraphType?: 'article' | 'website'
  publishedTime?: string | null
  modifiedTime?: string | null
  authors?: string[]
}

/** Open Graph locales are `language_TERRITORY`; the site writes British English. */
const OPEN_GRAPH_LOCALES: Readonly<Record<string, string>> = { en: 'en_GB' }

/** Search results cut a description off at about this many characters. */
const META_DESCRIPTION_MAX_LENGTH = 160
const ELLIPSIS = '…'

const TITLE_SEPARATOR = ' | '

// The profile is optional in site settings, so the card tags are too.
const twitterProfile: string | undefined = siteSettings.social.twitter
const twitterHandle = twitterProfile
  ? `@${new URL(twitterProfile).pathname.replace(/^\/+|\/+$/g, '')}`
  : undefined

const baseUrl = siteConfig.url.replace(/\/+$/, '')
const canonicalOrigin = new URL(baseUrl).origin
const previewOrigin =
  env.VERCEL_ENV === 'preview' && env.VERCEL_URL
    ? `https://${env.VERCEL_URL}`
    : undefined

export function absoluteUrl(
  path: string,
  locale: string = siteConfig.defaultLocale
) {
  const localeSegment = locale === siteConfig.defaultLocale ? '' : `/${locale}`
  const normalizedPath = path === '' || path.startsWith('/') ? path : `/${path}`
  return `${baseUrl}${localeSegment}${normalizedPath}`
}

export function socialCardUrl(url: string) {
  const resolved = new URL(url, `${baseUrl}/`)
  return previewOrigin && resolved.origin === canonicalOrigin
    ? `${previewOrigin}${resolved.pathname}${resolved.search}${resolved.hash}`
    : resolved.href
}

/**
 * Names the site in a title that does not already do so. For titles that come
 * from data (an idea, an RFP, a zine); a page's authored SEO title ships as
 * written.
 */
export function brandTitle(title: string): string {
  return title.toLowerCase().includes(siteConfig.name.toLowerCase())
    ? title
    : `${title}${TITLE_SEPARATOR}${siteConfig.name}`
}

/**
 * Collapses whitespace and cuts at a word, so a long CMS summary or a set of
 * show notes does not end mid-word wherever the search result runs out.
 */
export function truncateDescription(
  text: string,
  maxLength: number = META_DESCRIPTION_MAX_LENGTH
): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLength) return clean

  const room = maxLength - ELLIPSIS.length
  const lastSpace = clean.lastIndexOf(' ', room)
  // A cut that would keep under half the text (one long URL, or a script
  // written without spaces) falls back to a plain cut, taken by code point so
  // it cannot split a character.
  const cut =
    lastSpace >= room / 2
      ? clean.slice(0, lastSpace)
      : Array.from(clean).slice(0, room).join('')
  return `${cut.replace(/[\s.,;:!?–—-]+$/, '')}${ELLIPSIS}`
}

export async function createDefaultMetadata({
  title = '',
  description = '',
  keywords,
  locale,
  noindex = false,
  path = '',
  image,
  openGraphType = 'website',
  publishedTime,
  modifiedTime,
  authors,
}: DefaultMetadataProps): Promise<Metadata> {
  const _title = title || siteConfig.title
  const _description = description || siteConfig.description

  const fullUrl = absoluteUrl(path)
  const cardImage = image ?? {
    url: '/og.jpeg',
    width: 1200,
    height: 630,
    alt: _title,
  }
  const socialImage = { ...cardImage, url: socialCardUrl(cardImage.url) }

  return {
    title: _title,
    description: _description,
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: fullUrl,
      languages: {
        en: fullUrl,
        'x-default': fullUrl,
      },
      types: {
        'application/rss+xml': [
          { url: absoluteUrl('/rss/main.xml'), title: 'Logos Media' },
          { url: absoluteUrl('/rss/logos-state.xml'), title: 'Logos Podcast' },
        ],
        'application/atom+xml': absoluteUrl('/atom.xml'),
      },
    },
    openGraph: {
      title: _title,
      description: _description,
      url: socialCardUrl(fullUrl),
      type: openGraphType,
      locale: OPEN_GRAPH_LOCALES[locale] ?? locale,
      siteName: siteConfig.name,
      images: [socialImage],
      ...(openGraphType === 'article'
        ? {
            publishedTime: publishedTime ?? undefined,
            modifiedTime: modifiedTime ?? undefined,
            authors,
          }
        : {}),
    },
    // Use the resolved values, not the raw arguments: a page that relies on the
    // site-level title/description fallback would otherwise ship empty Twitter
    // tags and an empty OG image alt.
    twitter: {
      card: 'summary_large_image',
      site: twitterHandle,
      creator: twitterHandle,
      title: _title,
      description: _description,
      images: [socialImage.url],
    },
    icons: faviconIcons,
    creator: siteConfig.name,
    keywords: keywords ?? siteConfig.keywords,
    robots: {
      index: !noindex && env.NEXT_PUBLIC_API_MODE === 'production',
      follow: !noindex,
    },
  }
}
