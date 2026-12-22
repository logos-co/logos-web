import {
  PRESS_POST_FILES,
  pressArticleIndexSchema,
  pressAuthorsFileSchema,
  pressEpisodeIndexSchema,
  pressShowSchema,
  pressTagsFileSchema,
  type PressArticleIndex,
  type PressAuthor,
  type PressEpisodeIndex,
  type PressPostRef,
  type PressShow,
  type PressTag,
} from '../schemas/press'

import {
  ContentNotFoundError,
  contentPath,
  listDirectories,
  listFiles,
  readJson,
  readText,
} from './_fs'

export interface PressArticle extends PressArticleIndex {
  bodyHtml?: string
}

export interface PressEpisode extends PressEpisodeIndex {
  bodyHtml?: string
  transcriptHtml?: string
}

export interface PressLibrary {
  authors: PressAuthor[]
  tags: PressTag[]
  shows: PressShow[]
  articles: PressArticle[]
  episodes: PressEpisode[]
}

const PRESS_DIR = 'press'

const readOptionalText = async (
  filePath: string
): Promise<string | undefined> => {
  try {
    return await readText(filePath)
  } catch (err) {
    if (err instanceof ContentNotFoundError) return undefined
    throw err
  }
}

const readOptionalJson = async <T>(
  filePath: string,
  read: (path: string) => Promise<T>
): Promise<T | undefined> => {
  try {
    return await read(filePath)
  } catch (err) {
    if (err instanceof ContentNotFoundError) return undefined
    throw err
  }
}

const byPublishedAtDesc = (
  a: { publishedAt: string; slug: string },
  b: { publishedAt: string; slug: string }
) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug)

const assertSlug = (expected: string, actual: string, path: string) => {
  if (expected !== actual)
    throw new Error(`slug "${actual}" does not match its path ${path}`)
}

export const getPressAuthors = async (): Promise<PressAuthor[]> => {
  const file = await readOptionalJson(
    contentPath(PRESS_DIR, 'authors', 'en.json'),
    (path) => readJson(path, pressAuthorsFileSchema)
  )
  return file?.items ?? []
}

export const getPressTags = async (): Promise<PressTag[]> => {
  const file = await readOptionalJson(
    contentPath(PRESS_DIR, 'tags', 'en.json'),
    (path) => readJson(path, pressTagsFileSchema)
  )
  return file?.items ?? []
}

export const getPressShow = async (slug: string): Promise<PressShow> => {
  const path = contentPath(PRESS_DIR, 'shows', `${slug}.json`)
  const show = await readJson(path, pressShowSchema)
  assertSlug(slug, show.slug, path)
  return show
}

export const getPressShows = async (): Promise<PressShow[]> => {
  const files = await listFiles(contentPath(PRESS_DIR, 'shows'), '.json')
  const shows = await Promise.all(
    files.map((file) => getPressShow(file.slice(0, -'.json'.length)))
  )
  return shows.sort((a, b) => a.slug.localeCompare(b.slug))
}

export const getPressArticle = async (slug: string): Promise<PressArticle> => {
  const dir = contentPath(PRESS_DIR, 'articles', slug)
  const path = `${dir}/${PRESS_POST_FILES.index}`
  const index = await readJson(path, pressArticleIndexSchema)
  assertSlug(slug, index.slug, path)
  const bodyHtml = await readOptionalText(`${dir}/${PRESS_POST_FILES.body}`)
  return { ...index, ...(bodyHtml !== undefined && { bodyHtml }) }
}

export const getPressArticles = async (): Promise<PressArticle[]> => {
  const slugs = await listDirectories(contentPath(PRESS_DIR, 'articles'))
  const articles = await Promise.all(slugs.map(getPressArticle))
  return articles.sort(byPublishedAtDesc)
}

export const getPressEpisode = async (
  show: string,
  slug: string
): Promise<PressEpisode> => {
  const dir = contentPath(PRESS_DIR, 'podcasts', show, slug)
  const path = `${dir}/${PRESS_POST_FILES.index}`
  const index = await readJson(path, pressEpisodeIndexSchema)
  assertSlug(slug, index.slug, path)
  if (index.show !== show)
    throw new Error(`show "${index.show}" does not match its path ${path}`)
  const [bodyHtml, transcriptHtml] = await Promise.all([
    readOptionalText(`${dir}/${PRESS_POST_FILES.body}`),
    readOptionalText(`${dir}/${PRESS_POST_FILES.transcript}`),
  ])
  return {
    ...index,
    ...(bodyHtml !== undefined && { bodyHtml }),
    ...(transcriptHtml !== undefined && { transcriptHtml }),
  }
}

export const getPressEpisodes = async (
  show?: string
): Promise<PressEpisode[]> => {
  const shows = show
    ? [show]
    : await listDirectories(contentPath(PRESS_DIR, 'podcasts'))
  const episodes = await Promise.all(
    shows.map(async (showSlug) => {
      const slugs = await listDirectories(
        contentPath(PRESS_DIR, 'podcasts', showSlug)
      )
      return Promise.all(slugs.map((slug) => getPressEpisode(showSlug, slug)))
    })
  )
  return episodes.flat().sort(byPublishedAtDesc)
}

const postRefKey = (ref: PressPostRef): string =>
  ref.type === 'article'
    ? `article:${ref.slug}`
    : `episode:${ref.show}/${ref.slug}`

export const validatePressLibrary = (library: PressLibrary): void => {
  const authors = new Set(library.authors.map((author) => author.slug))
  const tags = new Set(library.tags.map((tag) => tag.slug))
  const shows = new Set(library.shows.map((show) => show.slug))
  const posts = new Set([
    ...library.articles.map((article) =>
      postRefKey({ type: 'article', slug: article.slug })
    ),
    ...library.episodes.map((episode) =>
      postRefKey({ type: 'episode', show: episode.show, slug: episode.slug })
    ),
  ])
  const problems: string[] = []
  const caseless = new Map<string, string>()
  for (const key of posts) {
    const folded = key.toLowerCase()
    const other = caseless.get(folded)
    if (other) problems.push(`${key} and ${other} differ only by letter case`)
    else caseless.set(folded, key)
  }
  const check =
    (owner: string, kind: string, known: Set<string>) => (value: string) => {
      if (!known.has(value))
        problems.push(`${owner}: unknown ${kind} "${value}"`)
    }

  for (const show of library.shows)
    show.hosts.forEach(check(`show ${show.slug}`, 'author', authors))

  const postsWithOwner = [
    ...library.articles.map((post) => ({
      post,
      owner: `article ${post.slug}`,
    })),
    ...library.episodes.map((post) => ({
      post,
      owner: `episode ${post.show}/${post.slug}`,
    })),
  ]
  for (const { post, owner } of postsWithOwner) {
    post.authors.forEach(check(owner, 'author', authors))
    post.tags.forEach(check(owner, 'tag', tags))
    post.relatedPosts
      .map(postRefKey)
      .forEach(check(owner, 'related post', posts))
  }
  for (const episode of library.episodes)
    check(
      `episode ${episode.show}/${episode.slug}`,
      'show',
      shows
    )(episode.show)

  if (problems.length > 0)
    throw new Error(`press content references: ${problems.join('; ')}`)
}

export const getPressLibrary = async (): Promise<PressLibrary> => {
  const [authors, tags, shows, articles, episodes] = await Promise.all([
    getPressAuthors(),
    getPressTags(),
    getPressShows(),
    getPressArticles(),
    getPressEpisodes(),
  ])
  const library = { authors, tags, shows, articles, episodes }
  validatePressLibrary(library)
  return library
}
