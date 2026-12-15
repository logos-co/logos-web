import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { writeFileAtomic } from './atomic-write'
import { env } from './env'
import type { BlogArticleDetail, BlogPodcastDetail } from '@repo/media/content'
import { sanitiseMediaArticle, sanitiseMediaPodcast } from './media-html'

export interface PressSnapshot {
  version: 1 | 2
  generatedAt?: string
  articles: BlogArticleDetail[]
  podcasts: BlogPodcastDetail[]
}

export const readPressSnapshot = async (
  filename: string
): Promise<PressSnapshot> => {
  const value: unknown = JSON.parse(await readFile(filename, 'utf8'))
  if (
    !value ||
    typeof value !== 'object' ||
    !('version' in value) ||
    (value.version !== 1 && value.version !== 2) ||
    !('articles' in value) ||
    !Array.isArray(value.articles) ||
    !('podcasts' in value) ||
    !Array.isArray(value.podcasts)
  ) {
    throw new Error(
      'Unsupported press content snapshot; build a new staging preview'
    )
  }
  // The snapshot is an internal build artifact produced by this app, never a browser input.
  const snapshot = value as PressSnapshot
  if (
    env.NEXT_PUBLIC_API_MODE !== 'staging' &&
    (snapshot.version === 2 ||
      [...snapshot.articles, ...snapshot.podcasts].some((post) => post.isDraft))
  ) {
    throw new Error(
      'A snapshot containing drafts is staging-only. Publish reviewed posts and capture a new snapshot before production.'
    )
  }
  return {
    ...snapshot,
    articles: snapshot.articles.map(sanitiseMediaArticle),
    podcasts: snapshot.podcasts.map(sanitiseMediaPodcast),
  }
}

let snapshot: Promise<PressSnapshot> | undefined

export const getPressSnapshot = (): Promise<PressSnapshot | null> => {
  const filename =
    env.PRESS_CONTENT_SNAPSHOT ??
    (env.PRESS_BUILD_SNAPSHOT ? BUILD_PRESS_SNAPSHOT_PATH : undefined)
  if (!filename) return Promise.resolve(null)
  snapshot ??= readPressSnapshot(filename)
  return snapshot
}

/**
 * Last published media the build fetched from the CMS, committed so a build
 * can still ship /media during a CMS outage (ALLOW_CONTENT_FETCH_FAILURE=1).
 * `scripts/generate-media-assets.ts` rewrites it after every successful fetch.
 */
export const FALLBACK_PRESS_SNAPSHOT_PATH = join(
  process.cwd(),
  'lib',
  'data',
  'press.snapshot.json'
)

export const BUILD_PRESS_SNAPSHOT_PATH = join(
  process.cwd(),
  '.media-images',
  'press-content.json'
)

export const toPressSnapshot = (
  articles: BlogArticleDetail[],
  podcasts: BlogPodcastDetail[]
): PressSnapshot => ({
  generatedAt: new Date().toISOString(),
  // Version 2 also prevents older production code from promoting draft previews.
  version: [...articles, ...podcasts].some((post) => post.isDraft) ? 2 : 1,
  articles,
  podcasts,
})

let fallbackSnapshot: Promise<PressSnapshot> | undefined

export const getFallbackPressSnapshot = (): Promise<PressSnapshot> => {
  fallbackSnapshot ??= readPressSnapshot(FALLBACK_PRESS_SNAPSHOT_PATH)
  return fallbackSnapshot
}

/**
 * Keeps published posts only, so the file is safe for production builds, and
 * drops the forum replies: they change daily, and the page refreshes them in
 * the browser anyway.
 */
export const toFallbackPressSnapshot = (
  articles: BlogArticleDetail[],
  podcasts: BlogPodcastDetail[]
): PressSnapshot => ({
  version: 1,
  articles: articles
    .filter((article) => !article.isDraft)
    .map(({ discussion: _discussion, ...article }) => article),
  podcasts: podcasts.filter((podcast) => !podcast.isDraft),
})

export const writeFallbackPressSnapshot = async (
  articles: BlogArticleDetail[],
  podcasts: BlogPodcastDetail[]
): Promise<void> => {
  await writeFileAtomic(
    FALLBACK_PRESS_SNAPSHOT_PATH,
    `${JSON.stringify({ ...toFallbackPressSnapshot(articles, podcasts), generatedAt: new Date().toISOString() }, null, 2)}\n`
  )
}
