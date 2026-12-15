import type {
  PressArticle,
  PressEpisode,
  PressLibrary,
} from '@repo/content/loaders'
import type { PressImage, PressPostRef } from '@repo/content/schemas'

import {
  normaliseMediaArticleHtml,
  normaliseSummaryHtml,
  stripBlogHtml,
  type BlogArticleDetail,
  type BlogImage,
  type BlogPodcastDetail,
  type BlogPostMeta,
} from '@repo/media/content'
import { siteMediaHtmlSanitiser } from '../media-html'
import { blockBoundaryInsensitiveHtml } from './html-blocks'

export interface PressSnapshot {
  version: 1 | 2
  generatedAt?: string
  articles: BlogArticleDetail[]
  podcasts: BlogPodcastDetail[]
}

export type UploadKey = (url: string) => string | undefined

export interface Mismatch {
  post: string
  field: string
  expected: unknown
  actual: unknown
}

export interface ComparisonReport {
  compared: number
  notInSnapshot: string[]
  notInFiles: string[]
  mismatches: Mismatch[]
}

const UPLOAD_URL =
  /(?:https:\/\/cms-press\.logos\.co\/uploads\/|\/cms\/uploads\/)([^"'\s<>)?#&]+)/g

const withUploadKeys = (html: string, key: UploadKey): string =>
  html.replace(UPLOAD_URL, (match) => `upload:${key(match) ?? match}`)

const withoutUploadLinkTargets = (html: string): string =>
  html.replace(/<a\b[^>]*\bhref="upload:[^"]*"[^>]*>/g, (tag) =>
    tag.replace(/\s(?:target|rel)="[^"]*"/g, '')
  )

const html = (value: string | undefined, key: UploadKey) =>
  value === undefined
    ? undefined
    : withoutUploadLinkTargets(
        blockBoundaryInsensitiveHtml(withUploadKeys(value, key))
      )

const image = (
  value: BlogImage | PressImage | null | undefined,
  title: string,
  key: UploadKey
) => {
  if (!value) return undefined
  if ('src' in value)
    return {
      url: key(value.src) ?? value.src,
      alt: value.alt || title,
      width: value.width,
      height: value.height,
      caption: stripBlogHtml(value.caption ?? ''),
    }
  return {
    url: key(value.url) ?? value.url,
    alt: value.alt,
    width: value.width,
    height: value.height,
    caption: value.caption ?? '',
  }
}

const date = (value: string | null) => value?.slice(0, 10) ?? null

const filePostMeta = (
  post: PressArticle | PressEpisode,
  library: PressLibrary
): Pick<
  BlogPostMeta,
  'summary' | 'summaryHtml' | 'subtitle' | 'tags' | 'authors'
> => {
  const name =
    (list: Array<{ slug: string; legacyId?: number; name: string }>) =>
    (slug: string) => {
      const entry = list.find((item) => item.slug === slug)!
      return { id: String(entry.legacyId), name: entry.name }
    }
  return {
    subtitle: post.subtitle,
    summary: stripBlogHtml(post.summary ?? ''),
    summaryHtml: normaliseSummaryHtml(post.summary ?? ''),
    tags: post.tags.map(name(library.tags)),
    authors: post.authors.map(name(library.authors)),
  }
}

const refSlug = (ref: PressPostRef) =>
  ref.type === 'article' ? ref.slug : `${ref.show}/${ref.slug}`

export const compareWithSnapshot = (
  library: PressLibrary,
  snapshot: PressSnapshot,
  key: UploadKey
): ComparisonReport => {
  const { sanitiseMediaArticle, sanitiseMediaPodcast } = siteMediaHtmlSanitiser(
    library.articles
      .filter((article) => article.fromWakuBlog)
      .map((article) => article.slug)
  )
  const mismatches: Mismatch[] = []
  const check = (
    post: string,
    field: string,
    expected: unknown,
    actual: unknown
  ) => {
    if (JSON.stringify(expected) !== JSON.stringify(actual))
      mismatches.push({ post, field, expected, actual })
  }
  const articles = new Map(library.articles.map((post) => [post.slug, post]))
  const episodes = new Map(
    library.episodes.map((post) => [`${post.show}/${post.slug}`, post])
  )
  let compared = 0

  const common = (
    id: string,
    snap: BlogPostMeta,
    file: PressArticle | PressEpisode,
    rendered: BlogPostMeta
  ) => {
    check(id, 'legacyId', snap.id, String(file.legacyId))
    check(id, 'slug', snap.slug, file.slug)
    check(id, 'title', snap.title, file.title)
    check(id, 'subtitle', snap.subtitle || undefined, file.subtitle)
    check(id, 'publishedAt', date(snap.publishedAt), date(file.publishedAt))
    check(id, 'summary', snap.summary, rendered.summary)
    check(
      id,
      'summaryHtml',
      html(snap.summaryHtml, key),
      html(rendered.summaryHtml, key)
    )
    check(id, 'tags', snap.tags, rendered.tags)
    check(id, 'authors', snap.authors, rendered.authors)
    check(
      id,
      'coverImage',
      image(snap.coverImage, snap.title, key),
      image(file.coverImage, file.title, key)
    )
    check(
      id,
      'ogImage',
      image(snap.ogImage, snap.title, key),
      image(file.ogImage, file.title, key)
    )
    check(id, 'discourseTopicId', snap.discourseTopicId, file.discourseTopicId)
  }

  for (const snap of snapshot.articles) {
    const file = articles.get(snap.slug)
    if (!file) continue
    compared++
    const body = file.bodyHtml
      ? normaliseMediaArticleHtml(file.bodyHtml)
      : undefined
    const rendered = sanitiseMediaArticle({
      ...snap,
      ...filePostMeta(file, library),
      bodyHtml: body?.html,
      toc: body?.toc ?? [],
      footnotes: body?.footnotes ?? [],
      blocks: file.blocks.length > 0 ? file.blocks : undefined,
    } satisfies BlogArticleDetail)
    const expected = sanitiseMediaArticle(snap)
    const id = `article ${snap.slug}`
    common(id, snap, file, rendered)
    check(
      id,
      'bodyHtml',
      html(expected.bodyHtml, key),
      html(rendered.bodyHtml, key)
    )
    check(id, 'toc', expected.toc, rendered.toc)
    check(id, 'footnotes', expected.footnotes, rendered.footnotes)
    check(id, 'blocks', expected.blocks, rendered.blocks)
    check(
      id,
      'relatedPosts',
      snap.relatedArticles.map((post) => post.slug),
      file.relatedPosts.map(refSlug)
    )
  }

  for (const snap of snapshot.podcasts) {
    const file = episodes.get(`${snap.showSlug}/${snap.slug}`)
    if (!file) continue
    compared++
    const body = file.bodyHtml
      ? normaliseMediaArticleHtml(file.bodyHtml)
      : undefined
    const show = library.shows.find((entry) => entry.slug === file.show)
    const rendered = sanitiseMediaPodcast({
      ...snap,
      ...filePostMeta(file, library),
      description: stripBlogHtml(file.summary ?? ''),
      bodyHtml: body?.html,
      footnotes: body?.footnotes ?? [],
      creditsHtml: file.credits
        ? normaliseMediaArticleHtml(file.credits).html
        : undefined,
      blocks: file.blocks.length > 0 ? file.blocks : undefined,
      relatedEpisodes: [],
    } satisfies BlogPodcastDetail)
    const expected = sanitiseMediaPodcast({ ...snap, relatedEpisodes: [] })
    const id = `episode ${snap.showSlug}/${snap.slug}`
    common(id, snap, file, rendered)
    check(id, 'description', snap.description, rendered.description)
    check(
      id,
      'bodyHtml',
      html(expected.bodyHtml, key),
      html(rendered.bodyHtml, key)
    )
    check(id, 'footnotes', expected.footnotes, rendered.footnotes)
    check(
      id,
      'creditsHtml',
      html(expected.creditsHtml, key),
      html(rendered.creditsHtml, key)
    )
    check(id, 'blocks', expected.blocks, rendered.blocks)
    check(id, 'episodeNumber', snap.episodeNumber, file.episodeNumber)
    check(id, 'show', snap.showSlug, file.show)
    check(id, 'showTitle', snap.show?.title, show?.title)
    check(
      id,
      'showDescription',
      html(snap.show?.description, key),
      html(show?.description, key)
    )
    check(
      id,
      'showLogo',
      image(snap.show?.logo, '', key),
      image(show?.logo, '', key)
    )
    check(
      id,
      'showHosts',
      snap.show?.hosts.map((host) => host.name),
      show?.hosts.map(
        (slug) => library.authors.find((author) => author.slug === slug)?.name
      )
    )
    check(
      id,
      'channels',
      snap.channels.map(({ name, url }) => ({ name, url })),
      file.channels
    )
    check(
      id,
      'relatedPosts',
      snap.relatedEpisodes.map((post) => `${post.showSlug}/${post.slug}`),
      file.relatedPosts.map(refSlug)
    )
  }

  const snapArticles = new Set(snapshot.articles.map((post) => post.slug))
  const snapEpisodes = new Set(
    snapshot.podcasts.map((post) => `${post.showSlug}/${post.slug}`)
  )
  return {
    compared,
    notInSnapshot: [
      ...library.articles
        .filter((post) => !snapArticles.has(post.slug))
        .map((post) => `article ${post.slug} (${date(post.publishedAt)})`),
      ...[...episodes.keys()]
        .filter((key) => !snapEpisodes.has(key))
        .map((key) => `episode ${key}`),
    ],
    notInFiles: [
      ...[...snapArticles]
        .filter((slug) => !articles.has(slug))
        .map((slug) => `article ${slug}`),
      ...[...snapEpisodes]
        .filter((key) => !episodes.has(key))
        .map((key) => `episode ${key}`),
    ],
    mismatches,
  }
}

type ComparedImage = { url: string; width: number; height: number } | undefined

const MONTHS =
  /^(?:January|February|March|April|May|June|July|August|September|October|November|December)$/

const words = (value: unknown): string[] =>
  (JSON.stringify(value) ?? '').split(/([^A-Za-z]+)/)

export const isMonthNameFix = (expected: unknown, actual: unknown): boolean => {
  const before = words(expected)
  const after = words(actual)
  if (before.length !== after.length) return false
  const changed = before.flatMap((word, index) =>
    word === after[index] ? [] : [[word, after[index]!] as const]
  )
  return (
    changed.length > 0 &&
    changed.every(([from, to]) => MONTHS.test(from) && MONTHS.test(to))
  )
}

export interface MismatchClassification {
  explained: {
    ogImageIsNotAnImageInStrapi: Mismatch[]
    imageDimensionsMissingInStrapi: Mismatch[]
    monthNameFixedInFiles: Mismatch[]
  }
  unexplained: Mismatch[]
}

export const classifyMismatches = (
  mismatches: readonly Mismatch[],
  notImages: ReadonlySet<string>
): MismatchClassification => {
  const explained: MismatchClassification['explained'] = {
    ogImageIsNotAnImageInStrapi: [],
    imageDimensionsMissingInStrapi: [],
    monthNameFixedInFiles: [],
  }
  const unexplained: Mismatch[] = []
  for (const mismatch of mismatches) {
    const expected = mismatch.expected as ComparedImage
    const actual = mismatch.actual as ComparedImage
    if (
      mismatch.field === 'ogImage' &&
      actual === undefined &&
      expected !== undefined &&
      notImages.has(expected.url)
    )
      explained.ogImageIsNotAnImageInStrapi.push(mismatch)
    else if (
      ['coverImage', 'ogImage', 'showLogo'].includes(mismatch.field) &&
      expected?.width === 0 &&
      expected.height === 0 &&
      JSON.stringify({ ...expected, width: 0, height: 0 }) ===
        JSON.stringify({ ...actual, width: 0, height: 0 })
    )
      explained.imageDimensionsMissingInStrapi.push(mismatch)
    else if (isMonthNameFix(mismatch.expected, mismatch.actual))
      explained.monthNameFixedInFiles.push(mismatch)
    else unexplained.push(mismatch)
  }
  return { explained, unexplained }
}
