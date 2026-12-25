import { ROUTES } from '@/constants/routes'
import siteConfig from '@/constants/site-config'
import type { BlogArticleDetail, BlogPodcastDetail } from '@repo/media/content'

type FeedPost = BlogArticleDetail | BlogPodcastDetail

interface RssDocumentInput {
  title: string
  description: string
  /** Path the feed is served at, for its self link. */
  feedPath: string
  /** Page the channel describes. Defaults to the media page. */
  sitePath?: string
  posts: ReadonlyArray<FeedPost>
}

const SITE_ORIGIN = 'https://logos.co'
const MEDIA_URL = `${SITE_ORIGIN}${ROUTES.media}`
const ATOM_FEED_URL = `${SITE_ORIGIN}/atom.xml`

const ATOM_NAMESPACE = 'http://www.w3.org/2005/Atom'
const DUBLIN_CORE_NAMESPACE = 'http://purl.org/dc/elements/1.1/'

const DEFAULT_AUDIO_TYPE = 'audio/mpeg'
const AUDIO_TYPES: Readonly<Record<string, string>> = {
  mp3: DEFAULT_AUDIO_TYPE,
  m4a: 'audio/x-m4a',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
}

/**
 * RSS 2.0 requires a byte length on every enclosure. The CMS does not store
 * the file size, and the RSS Best Practices Profile says to send 0 when the
 * size cannot be determined.
 */
const UNKNOWN_ENCLOSURE_LENGTH = 0

/**
 * Everything outside the XML 1.0 character range: control characters other
 * than tab, line feed and carriage return, unpaired surrogates, and U+FFFE and
 * U+FFFF. No escape can represent them, and a parser rejects the whole
 * document when it meets one.
 */
const XML_INVALID_CHARACTERS =
  /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu

const escapeXml = (value: string): string =>
  value
    .replace(XML_INVALID_CHARACTERS, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')

const postUrl = (post: FeedPost): string =>
  `${SITE_ORIGIN}${
    post.type === 'article'
      ? ROUTES.mediaArticle(post.slug)
      : ROUTES.mediaPodcast(post.showSlug, post.slug)
  }`

const postSummary = (post: FeedPost): string =>
  post.type === 'article' ? post.summary : post.description

/** CMS dates are external data: an unreadable one is left out, not emitted. */
function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const changedAt = (post: FeedPost): Date | null =>
  parseDate(post.modifiedAt) ?? parseDate(post.publishedAt)

/** A feed changed when its most recently changed post did. */
function lastChangedAt(posts: ReadonlyArray<FeedPost>): Date | null {
  const times = posts.flatMap((post) => changedAt(post)?.getTime() ?? [])
  return times.length > 0 ? new Date(Math.max(...times)) : null
}

function audioType(url: string): string {
  const extension = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase()
  return (extension && AUDIO_TYPES[extension]) || DEFAULT_AUDIO_TYPE
}

/**
 * blog.logos.co used the CMS post id as a non-permalink guid. Readers dedupe
 * on the guid, so keeping it stops every post resurfacing as unread once the
 * old feed URLs redirect here.
 */
function rssGuid(post: FeedPost, url: string): string {
  return post.id
    ? `<guid isPermaLink="false">${escapeXml(post.id)}</guid>`
    : `<guid isPermaLink="true">${escapeXml(url)}</guid>`
}

function rssEnclosure(post: FeedPost): string {
  if (post.type !== 'podcast') return ''

  const audioUrl = post.channels.find((channel) => channel.data?.audioFileUrl)
    ?.data?.audioFileUrl

  return audioUrl
    ? `<enclosure url="${escapeXml(audioUrl)}" length="${UNKNOWN_ENCLOSURE_LENGTH}" type="${audioType(audioUrl)}"/>`
    : ''
}

function rssItem(post: FeedPost): string {
  const url = postUrl(post)
  const published = parseDate(post.publishedAt)
  const pubDate = published
    ? `<pubDate>${published.toUTCString()}</pubDate>`
    : ''
  const creators = post.authors
    .map((author) => `<dc:creator>${escapeXml(author.name)}</dc:creator>`)
    .join('')
  const categories = post.tags
    .map((tag) => `<category>${escapeXml(tag.name)}</category>`)
    .join('')

  return `<item><title>${escapeXml(post.title)}</title><link>${escapeXml(url)}</link>${rssGuid(post, url)}<description>${escapeXml(postSummary(post))}</description>${pubDate}${creators}${categories}${rssEnclosure(post)}</item>`
}

export function buildRssDocument({
  title,
  description,
  feedPath,
  sitePath = ROUTES.media,
  posts,
}: RssDocumentInput): string {
  const lastChanged = lastChangedAt(posts)
  const lastBuildDate = lastChanged
    ? `<lastBuildDate>${lastChanged.toUTCString()}</lastBuildDate>`
    : ''
  const selfLink = `<atom:link href="${escapeXml(`${SITE_ORIGIN}${feedPath}`)}" rel="self" type="application/rss+xml"/>`

  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="${ATOM_NAMESPACE}" xmlns:dc="${DUBLIN_CORE_NAMESPACE}"><channel><title>${escapeXml(title)}</title><link>${SITE_ORIGIN}${sitePath}</link><description>${escapeXml(description)}</description><language>en</language>${lastBuildDate}${selfLink}${posts.map(rssItem).join('')}</channel></rss>`
}

const atomAuthor = (name: string): string =>
  `<author><name>${escapeXml(name)}</name></author>`

function atomEntry(post: FeedPost, feedUpdated: string): string {
  const url = postUrl(post)
  // Atom requires full RFC 3339 timestamps, but the CMS stores some dates as
  // a bare `YYYY-MM-DD`.
  const published = parseDate(post.publishedAt)?.toISOString()
  const categories = post.tags
    .map((tag) => `<category term="${escapeXml(tag.name)}"/>`)
    .join('')

  return `<entry><id>${escapeXml(url)}</id><title>${escapeXml(post.title)}</title><link href="${escapeXml(url)}"/>${published ? `<published>${published}</published>` : ''}<updated>${changedAt(post)?.toISOString() ?? feedUpdated}</updated>${post.authors.map((author) => atomAuthor(author.name)).join('')}${categories}<summary>${escapeXml(postSummary(post))}</summary></entry>`
}

/**
 * The feed author covers every entry the CMS lists no author for, which Atom
 * requires.
 */
export function buildAtomDocument(posts: ReadonlyArray<FeedPost>): string {
  const updated = (lastChangedAt(posts) ?? new Date(0)).toISOString()

  return `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="${ATOM_NAMESPACE}"><id>${MEDIA_URL}</id><title>Logos Media</title><link rel="alternate" type="text/html" href="${MEDIA_URL}"/><link rel="self" type="application/atom+xml" href="${ATOM_FEED_URL}"/><updated>${updated}</updated>${atomAuthor(siteConfig.name)}${posts.map((post) => atomEntry(post, updated)).join('')}</feed>`
}
