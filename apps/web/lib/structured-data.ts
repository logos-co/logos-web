import siteConfig from '@/constants/site-config'
import { absoluteUrl } from '@/lib/metadata'

import siteSettings from '../../../content/site/en/settings.json'

type JsonLdPrimitive = boolean | null | number | string
type JsonLdValue = JsonLdPrimitive | JsonLdObject | ReadonlyArray<JsonLdValue>

export interface JsonLdObject {
  readonly [key: string]: JsonLdValue | undefined
}

export interface BreadcrumbItem {
  name: string
  path: string
}

const SCHEMA_CONTEXT = 'https://schema.org'

/** How many of a collection's posts its structured data names. */
const COLLECTION_ITEM_LIMIT = 20

const SECONDS_PER_MINUTE = 60
const SECONDS_PER_HOUR = 3600

/** A byline the CMS uses for the organisation itself: "Logos", "Logos Team". */
const HOUSE_BYLINE = new RegExp(`^${siteConfig.name}( team)?$`, 'i')

const organizationId = (): string => `${absoluteUrl('')}/#organization`
const websiteId = (): string => `${absoluteUrl('')}/#website`

/** ISO 8601 duration, the form schema.org wants: 3435 seconds is `PT57M15S`. */
function toIsoDuration(totalSeconds: number | undefined): string | undefined {
  const whole = Math.round(totalSeconds ?? 0)
  if (whole <= 0) return undefined

  const hours = Math.floor(whole / SECONDS_PER_HOUR)
  const minutes = Math.floor((whole % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)
  const seconds = whole % SECONDS_PER_MINUTE

  return `PT${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds ? `${seconds}S` : ''}`
}

/**
 * A house byline is the organisation, under the same `@id` as the homepage
 * node. Typed as a Person it names someone who does not exist.
 */
function createAuthorJsonLd(name: string): JsonLdObject {
  return HOUSE_BYLINE.test(name.trim())
    ? {
        '@type': 'Organization',
        '@id': organizationId(),
        name: siteConfig.name,
        url: absoluteUrl(''),
      }
    : { '@type': 'Person', name }
}

export function createOrganizationJsonLd(): JsonLdObject {
  // Every owned profile configured in site settings belongs here. "Logos"
  // collides with the common noun for logo design — the query `logos` draws
  // ~32K impressions a quarter at under 1% CTR — so the entity signals are
  // what tell Google which Logos this is. Discord was configured in
  // settings.json but never reached the graph.
  const sameAs = [
    siteSettings.social.twitter,
    siteSettings.social.youtube,
    siteSettings.social.github,
    siteSettings.social.discord,
  ].filter((url): url is string => Boolean(url))

  // absoluteUrl('') is the trailing-slash-normalised site origin, so the entity
  // id matches the canonical URLs emitted everywhere else.
  const siteUrl = absoluteUrl('')

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${siteUrl}/#organization`,
    name: siteConfig.name,
    url: siteUrl,
    logo: absoluteUrl('/apple-touch-icon.png'),
    description: siteConfig.description,
    sameAs,
  }
}

/**
 * `WebSite` node for the homepage, linked to the `Organization` as its
 * publisher. Together the two give Google an explicit site-level entity to
 * attach the brand name to, which the site had no node for at all.
 */
export function createWebSiteJsonLd(): JsonLdObject {
  const siteUrl = absoluteUrl('')

  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    url: siteUrl,
    name: siteConfig.name,
    alternateName: siteConfig.title,
    description: siteConfig.description,
    inLanguage: siteConfig.defaultLocale,
    publisher: { '@id': `${siteUrl}/#organization` },
  }
}

export function createBreadcrumbListJsonLd(
  items: ReadonlyArray<BreadcrumbItem>,
  locale: string
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, locale),
    })),
  }
}

/** CMS text that is empty or only whitespace is left out, not emitted as "". */
const textOrUndefined = (value: string): string | undefined =>
  value.trim() || undefined

/**
 * Google wants full ISO 8601 datetimes, but the CMS stores some dates as a
 * bare `YYYY-MM-DD`. Unreadable values are left out rather than emitted.
 */
function toIsoDateTime(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export interface ArticleJsonLdInput {
  /** Canonical path of the article page. */
  path: string
  headline: string
  description: string
  /** Absolute URL of the share image. */
  image?: string | null
  /** ISO 8601 dates. */
  datePublished: string | null
  dateModified: string | null
  authors: ReadonlyArray<string>
  /** Tag names. */
  keywords?: ReadonlyArray<string>
  readingTimeMinutes?: number
}

/**
 * schema.org Article for a /media article. The publisher carries the same
 * `@id` as the homepage Organization node, plus the name and logo Google asks
 * for, because that node is only emitted on the homepage.
 */
export function createArticleJsonLd(input: ArticleJsonLdInput): JsonLdObject {
  const siteUrl = absoluteUrl('')
  const pageUrl = absoluteUrl(input.path)

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: textOrUndefined(input.description),
    url: pageUrl,
    image: input.image ?? undefined,
    datePublished: toIsoDateTime(input.datePublished),
    dateModified: toIsoDateTime(input.dateModified ?? input.datePublished),
    author: input.authors.map(createAuthorJsonLd),
    keywords: input.keywords?.length ? input.keywords : undefined,
    timeRequired: toIsoDuration(
      (input.readingTimeMinutes ?? 0) * SECONDS_PER_MINUTE
    ),
    inLanguage: siteConfig.defaultLocale,
    isPartOf: { '@id': websiteId() },
    publisher: {
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: siteConfig.name,
      url: siteUrl,
      logo: absoluteUrl('/apple-touch-icon.png'),
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
  }
}

export interface PodcastEpisodeJsonLdInput {
  /** Canonical path of the episode page. */
  path: string
  name: string
  description: string
  /** Absolute URL of the share image. */
  image?: string | null
  /** ISO 8601 date. */
  datePublished: string | null
  episodeNumber?: number | null
  /** The directly playable file, when the episode has one. */
  audio?: { url: string; durationSeconds?: number } | null
  series?: PodcastSeriesReference | null
}

interface PodcastSeriesReference {
  /** The show's slug. Two shows listed on one page stay two series. */
  slug: string
  name: string
  /** Canonical path of the page that lists the show's episodes. */
  path: string
  /** Path of the show's RSS feed. */
  feedPath?: string
}

const podcastSeriesId = (path: string, slug: string): string =>
  `${absoluteUrl(path)}#${slug}`

export function createPodcastEpisodeJsonLd(
  input: PodcastEpisodeJsonLdInput
): JsonLdObject {
  const duration = toIsoDuration(input.audio?.durationSeconds)

  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'PodcastEpisode',
    name: input.name,
    description: textOrUndefined(input.description),
    url: absoluteUrl(input.path),
    image: input.image ?? undefined,
    inLanguage: siteConfig.defaultLocale,
    datePublished: toIsoDateTime(input.datePublished),
    episodeNumber: input.episodeNumber ?? undefined,
    duration,
    associatedMedia: input.audio
      ? { '@type': 'AudioObject', contentUrl: input.audio.url, duration }
      : undefined,
    partOfSeries: input.series
      ? {
          '@type': 'PodcastSeries',
          '@id': podcastSeriesId(input.series.path, input.series.slug),
          name: input.series.name,
          url: absoluteUrl(input.series.path),
          webFeed: input.series.feedPath
            ? absoluteUrl(input.series.feedPath)
            : undefined,
        }
      : undefined,
  }
}

export interface PodcastSeriesJsonLdInput {
  /** Canonical path of the page that lists the show's episodes. */
  path: string
  /** The show's slug. */
  slug: string
  name: string
  description: string
  /** Path of the show's RSS feed. */
  feedPath: string
}

/**
 * schema.org PodcastSeries for a show's listing page. It carries the `@id`
 * every episode's `partOfSeries` points at, and the feed a podcast app needs
 * to subscribe.
 */
export function createPodcastSeriesJsonLd(
  input: PodcastSeriesJsonLdInput
): JsonLdObject {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'PodcastSeries',
    '@id': podcastSeriesId(input.path, input.slug),
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    webFeed: absoluteUrl(input.feedPath),
    inLanguage: siteConfig.defaultLocale,
    publisher: { '@id': organizationId() },
  }
}

export interface CollectionPageJsonLdInput {
  /** Canonical path of the listing page. */
  path: string
  name: string
  description: string
  /** Posts in the order the page shows them. */
  items: ReadonlyArray<{ name: string; path: string }>
}

/** schema.org CollectionPage for a listing, naming the first posts on it. */
export function createCollectionPageJsonLd(
  input: CollectionPageJsonLdInput
): JsonLdObject {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'CollectionPage',
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: siteConfig.defaultLocale,
    isPartOf: { '@id': websiteId() },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: input.items
        .slice(0, COLLECTION_ITEM_LIMIT)
        .map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          url: absoluteUrl(item.path),
        })),
    },
  }
}

export interface EventJsonLdInput {
  /** Canonical path of the page describing the event. */
  path: string
  name: string
  description: string
  /** Absolute URL of the share image. */
  image: string
  /** ISO 8601 dates. */
  startDate: string
  endDate: string
  place: { name: string; region: string; countryCode: string }
  /** Co-organisers alongside Logos. */
  partners?: ReadonlyArray<string>
}

/**
 * schema.org Event for an in-person programme. Logos is listed as organiser
 * with the same `@id` as the homepage Organization entity.
 */
export function createEventJsonLd(input: EventJsonLdInput): JsonLdObject {
  const siteUrl = absoluteUrl('')
  const pageUrl = absoluteUrl(input.path)

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    '@id': `${pageUrl}#event`,
    name: input.name,
    description: input.description,
    url: pageUrl,
    image: input.image,
    startDate: input.startDate,
    endDate: input.endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: input.place.name,
      address: {
        '@type': 'PostalAddress',
        addressRegion: input.place.region,
        addressCountry: input.place.countryCode,
      },
    },
    organizer: [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: siteConfig.name,
        url: siteUrl,
      },
      ...(input.partners ?? []).map((name) => ({
        '@type': 'Organization',
        name,
      })),
    ],
  }
}
