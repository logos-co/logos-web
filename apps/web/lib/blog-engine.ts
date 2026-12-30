import { ROUTES } from '@/constants/routes'
import { env } from '@/lib/env'
import { readMediaImageManifest } from '@/lib/media-image-manifest'
import { optimizeMediaImage } from '@/lib/media-images'
import type {
  BlogArticleDetail,
  BlogImage,
  BlogPodcastDetail,
  BlogPostMeta,
} from '@repo/media/content'
import {
  getAllBlogArticles,
  getAllBlogPodcasts,
  isPublishedPost,
} from '@/lib/blog-content'

export type BlogArticleRow = {
  title: string
  titleSerif?: string
  date: string
  galleryDate: string
  author: string
  description: string
  /** Default card image for backwards-compatible consumers. */
  image: string
  thumbnailImage: string
  galleryImage: string
  cardImage: string
  featuredImage: string
  href: string
  readingTime: number
}

export interface BlogArticleListingRow extends BlogArticleRow {
  summary: string
}

export type BlogPodcastRow = {
  title: string
  image: string
  description: string
  date: string
  episodeNumber?: number
  href: string
}

const stripHtml = (value: string): string =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

const formatLongDate = (iso?: string | null) => {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

const formatGalleryDate = (iso?: string | null) => {
  if (!iso) return ''
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso))
  return `${parts.find((p) => p.type === 'month')?.value ?? ''}.${parts.find((p) => p.type === 'day')?.value ?? ''}.${parts.find((p) => p.type === 'year')?.value ?? ''}`
}

const inferSerifPrefix = (title: string) => {
  const colonIndex = title.indexOf(':')
  if (colonIndex === -1 || colonIndex > 28) return undefined
  return title.slice(0, colonIndex + 1)
}

const hasImage = <T extends { image: string }>(item: T) =>
  item.image.trim().length > 0

const resizedImageUrl = (image: BlogImage | null): string =>
  optimizeMediaImage(image, readMediaImageManifest(), env.BASE_PATH ?? '')
    ?.url ?? ''

export const repeatToLength = <T>(items: T[], length: number): T[] =>
  Array.from({ length }, (_, index) => items[index % items.length])

const publishedTime = (post: BlogPostMeta): number =>
  post.publishedAt ? Date.parse(post.publishedAt) : 0

const newestPublished = <T extends BlogPostMeta>(posts: T[]): T[] =>
  posts
    .filter(isPublishedPost)
    .sort((a, b) => publishedTime(b) - publishedTime(a))

const hasTag = (post: BlogPostMeta, tag: string): boolean =>
  post.tags.some((item) => item.name.toLowerCase() === tag.toLowerCase())

const toArticleRow = (article: BlogArticleDetail): BlogArticleRow => {
  const featuredImage = article.coverImage?.url ?? ''
  const resizedImage = resizedImageUrl(article.coverImage)

  return {
    title: article.title,
    titleSerif: inferSerifPrefix(article.title),
    date: formatLongDate(article.publishedAt),
    galleryDate: formatGalleryDate(article.publishedAt),
    author: article.authors.map((author) => author.name).join(', ') || 'Logos',
    description: stripHtml(article.subtitle || article.summary || ''),
    image: featuredImage,
    thumbnailImage: resizedImage,
    galleryImage: resizedImage,
    cardImage: featuredImage,
    featuredImage,
    href: ROUTES.mediaArticle(article.slug),
    readingTime: article.readingTime > 0 ? article.readingTime : 1,
  }
}

const toPodcastRow = (podcast: BlogPodcastDetail): BlogPodcastRow => ({
  title: podcast.title,
  image: podcast.coverImage?.url ?? '',
  description: stripHtml(podcast.description || podcast.summary || ''),
  date: formatLongDate(podcast.publishedAt),
  episodeNumber: podcast.episodeNumber ?? undefined,
  href: ROUTES.mediaPodcast(podcast.showSlug, podcast.slug),
})

/**
 * Article cards across the site (home, technology stack, media). Reads the
 * same CMS data the article pages are built from, so every card links to a
 * page that exists.
 */
export const getLatestBlogArticles = async (
  limit = 4,
  tag?: string
): Promise<BlogArticleRow[]> =>
  newestPublished(await getAllBlogArticles())
    .filter((article) => !tag || hasTag(article, tag))
    .map(toArticleRow)
    .filter(hasImage)
    .slice(0, limit)

export const getBlogArticleListing = async (): Promise<
  BlogArticleListingRow[]
> =>
  newestPublished(await getAllBlogArticles()).map((article) => ({
    ...toArticleRow(article),
    summary: stripHtml(article.summary),
  }))

export const getLatestBlogPodcasts = async (
  limit = 20
): Promise<BlogPodcastRow[]> =>
  newestPublished(await getAllBlogPodcasts())
    .map(toPodcastRow)
    .filter(hasImage)
    .slice(0, limit)

export const getBlogPageData = async () => {
  const [articles, podcasts] = await Promise.all([
    getAllBlogArticles(),
    getLatestBlogPodcasts(),
  ])

  return {
    articles: newestPublished(articles).map(toArticleRow).filter(hasImage),
    podcasts,
  }
}
