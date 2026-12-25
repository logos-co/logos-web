import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { BlogArticleDetail, BlogPodcastDetail } from '@repo/media/content'

import {
  getAllBlogArticles,
  getAllBlogPodcasts,
  getBlogPodcastShowSlugs,
  isCmsUnavailable,
  isUsingPressSnapshot,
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
import { writeFileAtomic } from '../lib/atomic-write'
import {
  BUILD_PRESS_SNAPSHOT_PATH,
  FALLBACK_PRESS_SNAPSHOT_PATH,
  getPressSnapshot,
  getFallbackPressSnapshot,
  toPressSnapshot,
  writeFallbackPressSnapshot,
} from '../lib/press-snapshot'

/**
 * Reads every media post once, then writes what the static export needs next
 * to the pages: the RSS and Atom feeds, resized copies of the images the
 * detail pages show, and the index the media search runs on. After a live
 * CMS read it also refreshes the committed press snapshot that builds fall
 * back to with ALLOW_CONTENT_FETCH_FAILURE=1.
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

/**
 * The images live on the CMS too. Once it is known to be down, each download
 * would only wait out its timeout (10s per image, over an hour for an empty
 * cache), so use the cached variants and leave the rest alone.
 */
const cacheOnly = (): Promise<Buffer> =>
  Promise.reject(new Error('CMS unavailable, image not cached'))

const fixtureImageName = (url: string): string =>
  `${path.parse(new URL(url).pathname).name}.webp`

async function writeMediaImages(
  posts: MediaPost[]
): Promise<MediaImageManifest> {
  const startedAt = Date.now()
  const fixturesDir = env.PRESS_MEDIA_IMAGE_FIXTURES_DIR
  const offline = isCmsUnavailable()
  const urls = [...new Set(posts.flatMap(collectMediaImageUrls))]
  const fixtures = fixturesDir ? new Set(await readdir(fixturesDir)) : null
  const buildUrls = fixtures
    ? urls.filter((url) => fixtures.has(fixtureImageName(url)))
    : urls
  const fetchImage = fixturesDir
    ? (url: string) => readFile(path.join(fixturesDir, fixtureImageName(url)))
    : offline
      ? cacheOnly
      : undefined
  const { manifest, failures, skipped, marked, cacheHits, cacheMisses } =
    await buildMediaImages({
      urls: buildUrls,
      cacheDir: MEDIA_IMAGE_CACHE_DIR,
      outputDir: MEDIA_IMAGE_OUTPUT_DIR,
      fetchImage,
      markFailures: !fixturesDir && !offline,
    })

  if (fixturesDir && (buildUrls.length === 0 || failures.length > 0)) {
    throw new Error(
      `Press image fixtures could not be generated: ${failures.map(({ reason }) => reason).join('; ') || 'no fixture matches the snapshot'}`
    )
  }
  await mkdir(path.dirname(MEDIA_IMAGE_MANIFEST_PATH), { recursive: true })
  await writeFile(MEDIA_IMAGE_MANIFEST_PATH, JSON.stringify(manifest))

  // A failed download only costs speed: the page keeps the CMS URL.
  if (fixturesDir) {
    console.info(
      `Media images: using ${buildUrls.length} local fixtures, ${urls.length - buildUrls.length} other images keep their CMS URLs`
    )
  } else if (offline) {
    console.warn(
      `Media images: CMS unavailable, ${failures.length} uncached images stay on the CMS`
    )
  } else {
    for (const failure of failures) {
      console.warn(
        `Media image stays on the CMS, skipped for 24h: ${failure.reason} url=${failure.url}`
      )
    }
  }
  for (const { url, retryAfter } of marked) {
    console.warn(
      `Media image stays on the CMS, failed in an earlier build, retry after ${retryAfter} url=${url}`
    )
  }
  const seconds = Math.round((Date.now() - startedAt) / 1000)
  console.log(
    `Media images: ${Object.keys(manifest).length} resized, ${skipped.length} vector or animated, ${failures.length} failed, ${marked.length} skipped after an earlier failure, cache ${cacheHits} hits / ${cacheMisses} misses (${seconds}s)`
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
  const usingSnapshot = await isUsingPressSnapshot()
  recordContentSync({
    source: 'Articles',
    status: env.PRESS_CONTENT_SNAPSHOT
      ? 'reviewed'
      : usingSnapshot
        ? 'fallback'
        : 'live',
    detail: `${publishedArticles.length} published articles`,
    capturedAt: usingSnapshot
      ? ((await getPressSnapshot()) ?? (await getFallbackPressSnapshot()))
          .generatedAt
      : new Date().toISOString(),
  })

  // Refresh the committed outage fallback from live content only.
  if (!usingSnapshot) {
    await writeFallbackPressSnapshot(articles, podcasts)
    console.log(`Press snapshot: ${FALLBACK_PRESS_SNAPSHOT_PATH}`)
  }

  if (!env.PRESS_CONTENT_SNAPSHOT) {
    await mkdir(path.dirname(BUILD_PRESS_SNAPSHOT_PATH), { recursive: true })
    await writeFileAtomic(
      BUILD_PRESS_SNAPSHOT_PATH,
      JSON.stringify(toPressSnapshot(articles, podcasts))
    )
    console.log(`Build press snapshot: ${BUILD_PRESS_SNAPSHOT_PATH}`)
  }

  // Drafts get pages too (noindex), so their images are resized as well.
  const [manifest] = await Promise.all([
    writeMediaImages(posts),
    writeMediaFeeds(articles, podcasts, showSlugs),
  ])
  await writeMediaSearchIndex(posts, manifest)
}

await main()
