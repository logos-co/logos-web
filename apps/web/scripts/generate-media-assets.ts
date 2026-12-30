import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { BlogArticleDetail, BlogPodcastDetail } from '@repo/media/content'

import {
  getAllBlogArticles,
  getAllBlogPodcasts,
  getBlogPodcastShowSlugs,
} from '../lib/blog-content'
import { ROUTES } from '../constants/routes'
import { recordContentSync } from '../lib/content-sync'
import { env } from '../lib/env'
import {
  MEDIA_IMAGE_CACHE_DIR,
  MEDIA_IMAGE_MANIFEST_PATH,
  MEDIA_IMAGE_OUTPUT_DIR,
} from '../lib/media-image-manifest'
import { buildMediaImages } from '../lib/media-image-variants'
import {
  collectMediaImageUrls,
  type MediaImageManifest,
} from '../lib/media-images'
import { MEDIA_SEARCH_INDEX_FILE } from '../lib/media-search'
import { buildMediaSearchDocuments } from '../lib/media-search-index'
import { buildAtomDocument, buildRssDocument } from '../lib/media-feeds'

/**
 * Reads every media post once, then writes what the static export needs next
 * to the pages: the RSS and Atom feeds, resized copies of the images the
 * detail pages show, and the index the media search runs on.
 */

const outputRoot = path.resolve(process.cwd(), 'public')

type MediaPost = BlogArticleDetail | BlogPodcastDetail

const publishedTime = (post: MediaPost): number =>
  post.publishedAt ? Date.parse(post.publishedAt) : 0

const newestFirst = <T extends MediaPost>(posts: T[]): T[] =>
  [...posts].sort((a, b) => publishedTime(b) - publishedTime(a))

function showFeed(
  showSlug: string,
  episodes: BlogPodcastDetail[]
): string | null {
  if (episodes.length === 0) return null

  const show = episodes.find((episode) => episode.show)?.show
  const title = show?.title || showSlug
  return buildRssDocument({
    title,
    description: show?.descriptionText || `${title} podcast episodes`,
    feedPath: `/rss/${showSlug}.xml`,
    sitePath: ROUTES.mediaPodcasts,
    posts: episodes,
  })
}

async function writeMediaFeeds(
  articles: BlogArticleDetail[],
  podcasts: BlogPodcastDetail[],
  showSlugs: string[]
): Promise<void> {
  const publishedArticles = articles.filter(
    (article) => !article.isDraft && article.publishedAt
  )
  const publishedPodcasts = podcasts.filter(
    (podcast) => !podcast.isDraft && podcast.publishedAt
  )
  const allPosts = newestFirst([...publishedArticles, ...publishedPodcasts])

  // One feed per show the CMS knows about, so a new show does not leave its
  // subscribers on a redirect to a missing file. A show with no published
  // episodes has nothing to put in one yet.
  const showFeeds = showSlugs.map((showSlug) => ({
    showSlug,
    body: showFeed(
      showSlug,
      newestFirst(
        publishedPodcasts.filter((podcast) => podcast.showSlug === showSlug)
      )
    ),
  }))
  for (const { showSlug, body } of showFeeds) {
    if (body) continue
    console.warn(
      `Skipping public/rss/${showSlug}.xml -- the show has no published episodes`
    )
  }

  const rssDir = path.join(outputRoot, 'rss')
  await mkdir(rssDir, { recursive: true })
  // blog.logos.co/rss/main.xml only ever carried articles; episodes have their
  // own show feeds. Keep it that way so the redirect changes nothing for
  // existing subscribers.
  const articlesRss = buildRssDocument({
    title: 'Logos Media',
    description: 'Articles from Logos',
    feedPath: '/rss/main.xml',
    posts: newestFirst(publishedArticles),
  })
  const allPostsRss = buildRssDocument({
    title: 'Logos Media',
    description: 'Articles and podcasts from Logos',
    feedPath: '/rss.xml',
    posts: allPosts,
  })
  const atom = buildAtomDocument(allPosts)

  await Promise.all([
    writeFile(path.join(rssDir, 'main.xml'), articlesRss),
    ...showFeeds.flatMap(({ showSlug, body }) =>
      body ? [writeFile(path.join(rssDir, `${showSlug}.xml`), body)] : []
    ),
    writeFile(path.join(outputRoot, 'rss.xml'), allPostsRss),
    writeFile(path.join(outputRoot, 'atom.xml'), atom),
    writeFile(path.join(outputRoot, 'atom_page2.xml'), atom),
  ])
}

async function writeMediaImages(
  posts: MediaPost[]
): Promise<MediaImageManifest> {
  const startedAt = Date.now()
  const paths = [...new Set(posts.flatMap(collectMediaImageUrls))]
  const { manifest, failures, skipped, cacheHits, cacheMisses } =
    await buildMediaImages({
      paths,
      publicDir: outputRoot,
      cacheDir: MEDIA_IMAGE_CACHE_DIR,
      outputDir: MEDIA_IMAGE_OUTPUT_DIR,
    })
  if (failures.length > 0) {
    throw new Error(
      `Media images could not be resized: ${failures.map(({ path, reason }) => `${path} (${reason})`).join('; ')}`
    )
  }
  await mkdir(path.dirname(MEDIA_IMAGE_MANIFEST_PATH), { recursive: true })
  await writeFile(MEDIA_IMAGE_MANIFEST_PATH, JSON.stringify(manifest))

  const seconds = Math.round((Date.now() - startedAt) / 1000)
  console.log(
    `Media images: ${Object.keys(manifest).length} resized, ${skipped.length} vector or animated, cache ${cacheHits} hits / ${cacheMisses} misses (${seconds}s)`
  )
  return manifest
}

async function writeMediaSearchIndex(
  posts: MediaPost[],
  manifest: MediaImageManifest
): Promise<void> {
  const documents = buildMediaSearchDocuments(
    posts,
    manifest,
    env.BASE_PATH ?? ''
  )
  await writeFile(
    path.join(outputRoot, MEDIA_SEARCH_INDEX_FILE),
    JSON.stringify({ documents })
  )
  console.log(`Media search index: ${documents.length} posts`)
}

async function main(): Promise<void> {
  const [articles, podcasts, showSlugs] = await Promise.all([
    getAllBlogArticles(),
    getAllBlogPodcasts(),
    getBlogPodcastShowSlugs(),
  ])
  const posts = [...articles, ...podcasts]
  const publishedArticles = articles.filter((article) => !article.isDraft)
  if (env.CONTENT_SYNC_DIR) {
    await writeFile(
      path.join(env.CONTENT_SYNC_DIR, 'article-slugs.json'),
      JSON.stringify(publishedArticles.map((article) => article.slug))
    )
  }
  recordContentSync({
    source: 'Articles',
    status: 'reviewed',
    detail: `${publishedArticles.length} published articles`,
  })

  // Drafts get pages too (noindex), so their images are resized as well.
  const [manifest] = await Promise.all([
    writeMediaImages(posts),
    writeMediaFeeds(articles, podcasts, showSlugs),
  ])
  await writeMediaSearchIndex(posts, manifest)
}

await main()
