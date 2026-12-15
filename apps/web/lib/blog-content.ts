import {
  getPressLibrary,
  type PressArticle,
  type PressEpisode,
  type PressLibrary,
} from '@repo/content/loaders'
import type {
  PressAuthor,
  PressImage,
  PressPostRef,
  PressShow,
  PressTag,
} from '@repo/content/schemas'
import {
  estimateReadingTime,
  normaliseMediaArticleHtml,
  normaliseSummaryHtml,
  stripBlogHtml,
  type BlogArticleDetail,
  type BlogAuthor,
  type BlogDiscussion,
  type BlogDynamicBlock,
  type BlogImage,
  type BlogPodcastChannel,
  type BlogPodcastDetail,
  type BlogPodcastShow,
  type BlogPostMeta,
} from '@repo/media/content'

import { mapWithConcurrency } from '@/lib/concurrency'
import { allowContentFetchFailure } from '@/lib/content-fetch-fallback'
import { fetchDiscourseTopic } from '@/lib/discourse-topic'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { siteMediaHtmlSanitiser } from '@/lib/media-html'
import { resolveAudioFromApplePodcasts } from '@/lib/podcast-feed'
import { getPressOgImage, readPressOgManifest } from '@/lib/press-og-image'

export const DEFAULT_PODCAST_SHOW_SLUG = 'logos-state'
const BUILD_FETCH_CONCURRENCY = 6
const SAME_AUTHOR_ARTICLES_LIMIT = 10
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i

export function isSafeSlug(slug: string): boolean {
  return SAFE_SLUG.test(slug)
}

function keepSafeSlug(label: string, slug: string): boolean {
  if (isSafeSlug(slug)) return true
  logger.warn(`Skipping ${label} with an unsafe slug`, { slug })
  return false
}

type SimplecastEpisodeResponse = {
  duration?: number | null
  ad_free_audio_file_url?: string | null
  audio_file?: {
    url?: string | null
  } | null
}

const truncate = (value: string, limit = 200) =>
  value.length > limit
    ? `${value.slice(0, limit)}...(${value.length} chars)`
    : value

async function fetchDiscussion(
  topicId: number | undefined
): Promise<BlogDiscussion | undefined> {
  if (!topicId) return undefined

  // A forum outage must not fail the build: the page still links to the
  // forum and the browser refreshes the replies after load.
  try {
    return await fetchDiscourseTopic(topicId, { cache: 'force-cache' })
  } catch (error) {
    logger.warn('Discourse topic unavailable at build time', {
      topicId,
      error,
    })
    return undefined
  }
}

function extractSimplecastEpisodeId(url: string): string | undefined {
  return /^https:\/\/player\.simplecast\.com\/([^/?]+)(?:[/?]|$)/i.exec(
    url
  )?.[1]
}

async function fetchSimplecastEpisodeData(
  episodeId: string,
  label: string
): Promise<BlogPodcastChannel['data'] | undefined> {
  if (!env.SIMPLECAST_ACCESS_TOKEN) return undefined

  const response = await fetch(
    `https://api.simplecast.com/episodes/${episodeId}`,
    {
      cache: 'force-cache',
      headers: {
        Accept: 'application/json',
        Authorization: env.SIMPLECAST_ACCESS_TOKEN,
      },
    }
  )
  const text = await response.text()
  if (!response.ok) {
    throw new Error(
      `${label} Simplecast fetch failed: status=${response.status} body=${truncate(text)}`
    )
  }

  const episode = JSON.parse(text) as SimplecastEpisodeResponse
  const audioFileUrl =
    episode.ad_free_audio_file_url ?? episode.audio_file?.url ?? undefined
  if (!audioFileUrl && !episode.duration) return undefined

  return {
    audioFileUrl,
    duration: episode.duration ?? undefined,
  }
}

async function enrichSimplecastChannels(
  podcast: BlogPodcastDetail
): Promise<BlogPodcastDetail> {
  const channels = await Promise.all(
    podcast.channels.map(async (channel) => {
      if (channel.name !== 'Simplecast') return channel

      const episodeId = extractSimplecastEpisodeId(channel.url)
      if (!episodeId) return channel

      try {
        if (!env.SIMPLECAST_ACCESS_TOKEN) {
          if (env.NEXT_PUBLIC_API_MODE !== 'production') return channel
          throw new Error(
            `Podcast ${podcast.slug} Simplecast channel requires SIMPLECAST_ACCESS_TOKEN`
          )
        }
        const data = await fetchSimplecastEpisodeData(
          episodeId,
          `Podcast ${podcast.slug}`
        )
        return data ? { ...channel, data } : channel
      } catch (error) {
        allowContentFetchFailure(
          `Simplecast (${podcast.slug})`,
          error,
          'ALLOW_SIMPLECAST_FETCH_FAILURE'
        )
        return channel
      }
    })
  )

  return { ...podcast, channels }
}

const channelKey = (name: string) => name.toLowerCase().replace(/[\s_]/g, '')

/**
 * Neither Apple Podcasts nor Spotify is good enough on its own: Apple's iframe
 * embed renders an empty placeholder, and Spotify's only serves a 60 second
 * preview to logged out listeners. Resolve the underlying audio file so the
 * regular audio player can take over and play the whole episode.
 *
 * Only episodes that cannot already be played are resolved, so the common
 * Youtube or Simplecast episode costs no lookup.
 */
async function enrichApplePodcastsChannel(
  podcast: BlogPodcastDetail
): Promise<BlogPodcastDetail> {
  const isPlayable = podcast.channels.some(
    (channel) =>
      channelKey(channel.name) === 'youtube' ||
      Boolean(channel.data?.audioFileUrl)
  )

  if (isPlayable) return podcast

  const applePodcasts = podcast.channels.find(
    (channel) => channelKey(channel.name) === 'applepodcasts'
  )

  if (!applePodcasts) return podcast

  const data = await resolveAudioFromApplePodcasts(
    applePodcasts.url,
    podcast.title
  )

  if (!data) return podcast

  return {
    ...podcast,
    channels: podcast.channels.map((channel) =>
      channel === applePodcasts ? { ...channel, data } : channel
    ),
  }
}

type PressPost = PressArticle | PressEpisode

const recordId = (record: { legacyId?: number; slug: string }): string =>
  record.legacyId ? String(record.legacyId) : record.slug

const postId = (post: PressPost): string =>
  post.legacyId ? String(post.legacyId) : ''

const publishDate = (post: PressPost): string => post.publishedAt.slice(0, 10)

function toBlogImage(
  image: PressImage | undefined,
  fallbackAlt = ''
): BlogImage | null {
  if (!image) return null
  return {
    url: image.src,
    width: image.width,
    height: image.height,
    caption: image.caption ?? '',
    alt: image.alt || fallbackAlt,
  }
}

const named =
  <T extends PressAuthor | PressTag>(records: readonly T[]) =>
  (slugs: readonly string[]): BlogAuthor[] => {
    const bySlug = new Map(records.map((record) => [record.slug, record]))
    return slugs.flatMap((slug) => {
      const record = bySlug.get(slug)
      return record ? [{ id: recordId(record), name: record.name }] : []
    })
  }

function toBlogBlocks(post: PressPost): BlogDynamicBlock[] | undefined {
  return post.blocks.length > 0 ? [...post.blocks] : undefined
}

function postMeta(post: PressPost, library: PressLibrary): BlogPostMeta {
  const rawSummary = post.summary ?? ''
  const date = publishDate(post)
  return {
    id: postId(post),
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle,
    summary: stripBlogHtml(rawSummary),
    summaryHtml: normaliseSummaryHtml(rawSummary),
    publishedAt: date,
    modifiedAt: date,
    createdAt: date,
    tags: named(library.tags)(post.tags),
    authors: named(library.authors)(post.authors),
    coverImage: toBlogImage(post.coverImage, post.title),
    ogImage: toBlogImage(post.ogImage, post.title),
    isDraft: false,
    discourseTopicId: post.discourseTopicId,
  }
}

const relatedMeta = (post: PressPost, library: PressLibrary): BlogPostMeta => ({
  ...postMeta(post, library),
  ogImage: null,
  discourseTopicId: undefined,
})

function readingTime(post: PressPost, bodyHtml: string | undefined): number {
  if (bodyHtml) return estimateReadingTime(bodyHtml.replace(/>\n</g, '><'))
  const document = post.blocks.find(
    (block) => block.type === 'interactive-embed' && block.fullHtml
  )
  return estimateReadingTime(
    document?.type === 'interactive-embed' ? (document.fullHtml ?? '') : ''
  )
}

const sameAuthorMeta = (article: BlogArticleDetail): BlogPostMeta => ({
  id: article.id,
  slug: article.slug,
  title: article.title,
  subtitle: article.subtitle,
  summary: article.summary,
  summaryHtml: article.summaryHtml,
  publishedAt: article.publishedAt,
  modifiedAt: article.modifiedAt,
  createdAt: article.createdAt,
  tags: article.tags,
  authors: article.authors,
  coverImage: article.coverImage,
  ogImage: null,
  isDraft: false,
  discourseTopicId: undefined,
})

const newestPublishedFirst = (
  a: BlogArticleDetail,
  b: BlogArticleDetail
): number => {
  const left = a.publishedAt ?? ''
  const right = b.publishedAt ?? ''
  return left < right ? 1 : left > right ? -1 : 0
}

export function sameAuthorArticles(
  article: BlogArticleDetail,
  articles: ReadonlyArray<BlogArticleDetail>
): BlogPostMeta[] {
  const authorIds = new Set(article.authors.map((author) => author.id))
  return articles
    .filter(
      (other) =>
        other.slug !== article.slug &&
        !other.isDraft &&
        other.authors.some((author) => authorIds.has(author.id))
    )
    .sort(newestPublishedFirst)
    .slice(0, SAME_AUTHOR_ARTICLES_LIMIT)
    .map(sameAuthorMeta)
}

const relatedOf = <T extends PressPost>(
  post: PressPost,
  type: PressPostRef['type'],
  find: (ref: PressPostRef) => T | undefined
): T[] =>
  post.relatedPosts
    .filter((ref) => ref.type === type)
    .flatMap((ref) => {
      const related = find(ref)
      return related ? [related] : []
    })

function toBlogShow(
  show: PressShow | undefined,
  library: PressLibrary,
  withHosts: boolean
): BlogPodcastShow | undefined {
  if (!show) return undefined
  return {
    id: recordId(show),
    slug: show.slug,
    title: show.title,
    description: show.description,
    descriptionText: stripBlogHtml(show.description),
    logo: toBlogImage(show.logo),
    hosts: withHosts ? named(library.authors)(show.hosts) : [],
  }
}

interface PressContent {
  library: PressLibrary
  articles: BlogArticleDetail[]
  podcasts: BlogPodcastDetail[]
}

async function buildPressContent(): Promise<PressContent> {
  const library = await getPressLibrary()
  const { sanitiseMediaArticle, sanitiseMediaPodcast } = siteMediaHtmlSanitiser(
    library.articles
      .filter((article) => article.fromWakuBlog)
      .map((article) => article.slug)
  )
  const articlesBySlug = new Map(
    library.articles.map((article) => [article.slug, article])
  )
  const episodesByPath = new Map(
    library.episodes.map((episode) => [
      `${episode.show}/${episode.slug}`,
      episode,
    ])
  )
  const showsBySlug = new Map(library.shows.map((show) => [show.slug, show]))

  const articles = library.articles
    .filter((article) => keepSafeSlug('article', article.slug))
    .map((article): BlogArticleDetail => {
      const body = article.bodyHtml
        ? normaliseMediaArticleHtml(article.bodyHtml)
        : undefined
      return {
        ...postMeta(article, library),
        type: 'article',
        readingTime: readingTime(article, body?.html),
        toc: body?.toc ?? [],
        footnotes: body?.footnotes ?? [],
        bodyHtml: body?.html,
        blocks: toBlogBlocks(article),
        relatedArticles: relatedOf(article, 'article', (ref) =>
          articlesBySlug.get(ref.slug)
        ).map((related) => relatedMeta(related, library)),
        articlesFromSameAuthors: [],
        discussion: undefined,
      }
    })
  const withSameAuthors = await mapWithConcurrency(
    articles,
    BUILD_FETCH_CONCURRENCY,
    async (article) =>
      sanitiseMediaArticle({
        ...article,
        articlesFromSameAuthors: sameAuthorArticles(article, articles),
        discussion: await fetchDiscussion(article.discourseTopicId),
      })
  )

  const relatedEpisode = (episode: PressEpisode): BlogPodcastDetail => {
    const meta = postMeta(episode, library)
    return {
      ...meta,
      ogImage: null,
      discourseTopicId: undefined,
      type: 'podcast',
      description: stripBlogHtml(episode.summary ?? ''),
      episodeNumber: episode.episodeNumber,
      showSlug: episode.show,
      show: toBlogShow(showsBySlug.get(episode.show), library, false),
      channels: [],
      credits: [],
      transcription: [],
      relatedEpisodes: [],
      footnotes: [],
    }
  }

  const podcasts = await mapWithConcurrency(
    library.episodes.filter(
      (episode) =>
        keepSafeSlug('podcast', episode.slug) &&
        keepSafeSlug('podcast show', episode.show)
    ),
    BUILD_FETCH_CONCURRENCY,
    async (episode) => {
      const body = episode.bodyHtml
        ? normaliseMediaArticleHtml(episode.bodyHtml)
        : undefined
      const podcast: BlogPodcastDetail = {
        ...postMeta(episode, library),
        type: 'podcast',
        description: stripBlogHtml(episode.summary ?? ''),
        episodeNumber: episode.episodeNumber,
        showSlug: episode.show,
        show: toBlogShow(showsBySlug.get(episode.show), library, true),
        channels: episode.channels.map(({ name, url }) => ({ name, url })),
        credits: [],
        creditsHtml: episode.credits
          ? normaliseMediaArticleHtml(episode.credits).html
          : undefined,
        transcription: [],
        content: undefined,
        bodyHtml: body?.html,
        blocks: toBlogBlocks(episode),
        relatedEpisodes: relatedOf(episode, 'episode', (ref) =>
          ref.type === 'episode'
            ? episodesByPath.get(`${ref.show}/${ref.slug}`)
            : undefined
        ).map((related) => relatedEpisode(related)),
        footnotes: body?.footnotes ?? [],
      }
      return enrichApplePodcastsChannel(
        await enrichSimplecastChannels(sanitiseMediaPodcast(podcast))
      )
    }
  )

  return { library, articles: withSameAuthors, podcasts }
}

let pressContent: Promise<PressContent> | undefined

const getPressContent = (): Promise<PressContent> => {
  pressContent ??= buildPressContent()
  return pressContent
}

export async function getBlogArticleSlugs(): Promise<string[]> {
  const { articles } = await getPressContent()
  return articles.map((article) => article.slug)
}

export async function getBlogPodcastPaths(): Promise<
  Array<{ showSlug: string; slug: string }>
> {
  const { podcasts } = await getPressContent()
  return podcasts.map(({ showSlug, slug }) => ({ showSlug, slug }))
}

export async function getBlogPodcastShowSlugs(): Promise<string[]> {
  const paths = await getBlogPodcastPaths()
  return [...new Set(paths.map((path) => path.showSlug))].sort((a, b) =>
    a.localeCompare(b)
  )
}

export async function getBlogArticleDetail(
  slug: string
): Promise<BlogArticleDetail> {
  const { articles } = await getPressContent()
  const article = articles.find((item) => item.slug === slug)
  if (!article) throw new Error(`Article not found: ${slug}`)
  return article
}

export async function getBlogPodcastDetail(
  showSlug: string,
  slug: string
): Promise<BlogPodcastDetail> {
  const { podcasts } = await getPressContent()
  const podcast = podcasts.find(
    (item) => item.slug === slug && item.showSlug === showSlug
  )
  if (!podcast) throw new Error(`Podcast not found: ${showSlug}/${slug}`)
  return podcast
}

/** Live posts with a publish date: drafts render (noindex) but are never listed. */
export const isPublishedPost = (
  post: Pick<BlogPostMeta, 'isDraft' | 'publishedAt'>
): boolean => !post.isDraft && Boolean(post.publishedAt)

/** Every article, newest first. */
export async function getAllBlogArticles(): Promise<BlogArticleDetail[]> {
  return (await getPressContent()).articles
}

/** Every podcast episode, newest first. */
export async function getAllBlogPodcasts(): Promise<BlogPodcastDetail[]> {
  return (await getPressContent()).podcasts
}

export async function isWakuBlogArticle(slug: string): Promise<boolean> {
  const { library } = await getPressContent()
  return library.articles.some(
    (article) => article.slug === slug && article.fromWakuBlog === true
  )
}

export async function getBlogSocialImage(
  ref: PressPostRef
): Promise<BlogImage | undefined> {
  const { library } = await getPressContent()
  const record =
    ref.type === 'article'
      ? library.articles.find((article) => article.slug === ref.slug)
      : library.episodes.find(
          (episode) => episode.show === ref.show && episode.slug === ref.slug
        )
  if (!record) return undefined
  const image = getPressOgImage(ref, record, readPressOgManifest())
  return (
    image && {
      url: image.src,
      alt: image.alt,
      width: image.width,
      height: image.height,
    }
  )
}
