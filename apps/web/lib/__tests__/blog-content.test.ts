import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { envStub } = vi.hoisted(() => ({
  envStub: {
    NEXT_PUBLIC_API_MODE: undefined as string | undefined,
    SIMPLECAST_ACCESS_TOKEN: undefined as string | undefined,
    ALLOW_CONTENT_FETCH_FAILURE: false,
    ALLOW_SIMPLECAST_FETCH_FAILURE: false,
  },
}))

vi.mock('@/lib/env', () => ({ env: envStub }))
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

const FIXTURE_ROOT = resolve(
  __dirname,
  '../../../../packages/content/src/loaders/__tests__/fixtures/press-content'
)

const fetchMock = vi.fn(async (input: string | URL) => {
  throw new Error(`unexpected fetch ${String(input)}`)
})

const loadBlogContent = async () => {
  vi.resetModules()
  return import('@/lib/blog-content')
}

beforeEach(() => {
  vi.stubEnv('LOGOS_CONTENT_ROOT', FIXTURE_ROOT)
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockClear()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('press content from content/press', () => {
  it('maps an article file to the shape the media pages render', async () => {
    const { getBlogArticleDetail, getBlogArticleSlugs } =
      await loadBlogContent()

    await expect(getBlogArticleSlugs()).resolves.toEqual(['private-by-default'])
    const article = await getBlogArticleDetail('private-by-default')

    expect(article).toMatchObject({
      type: 'article',
      id: '186',
      title: 'Private by default',
      subtitle: 'Why privacy is a public good',
      summary: 'Privacy is a precondition for a free society.',
      publishedAt: '2026-10-02',
      isDraft: false,
      discourseTopicId: 4321,
      authors: [
        { id: '8', name: 'Logos' },
        { id: '3', name: 'Jarrad Hope' },
      ],
      coverImage: {
        url: '/cms/uploads/private-by-default.jpg',
        alt: 'A locked door',
        width: 1200,
        height: 630,
        caption: '',
      },
      ogImage: null,
      relatedArticles: [],
    })
    expect(article.bodyHtml).toContain(
      '/cms/uploads/private-by-default-inline.jpg'
    )
    expect(article.discussion).toBeUndefined()
  })

  it('maps an episode with its show and related posts of the same type', async () => {
    const { getBlogPodcastDetail, getBlogPodcastPaths } =
      await loadBlogContent()

    await expect(getBlogPodcastPaths()).resolves.toEqual([
      { showSlug: 'logos-state', slug: 'sovereign-cities' },
    ])
    const episode = await getBlogPodcastDetail(
      'logos-state',
      'sovereign-cities'
    )

    expect(episode).toMatchObject({
      type: 'podcast',
      id: '201',
      description: 'A conversation about charter cities.',
      episodeNumber: 14,
      show: {
        id: '1',
        slug: 'logos-state',
        title: 'Logos Podcast',
        hosts: [{ id: '3', name: 'Jarrad Hope' }],
      },
      relatedEpisodes: [],
    })
    expect(episode.channels.map((channel) => channel.name)).toEqual([
      'Youtube',
      'Apple_Podcasts',
    ])
    expect(episode.creditsHtml).toContain('Produced by Logos.')
  })

  it('never asks the old blog CMS', async () => {
    const { getAllBlogArticles, getAllBlogPodcasts } = await loadBlogContent()

    await getAllBlogArticles()
    await getAllBlogPodcasts()

    const urls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(urls.filter((url) => url.includes('cms-press.logos.co'))).toEqual([])
  })

  it('uses the generated share image for a record without one', async () => {
    const { getBlogSocialImage } = await loadBlogContent()

    await expect(
      getBlogSocialImage({ type: 'article', slug: 'private-by-default' })
    ).resolves.toBeUndefined()
  })
})

describe('articles migrated from blog.waku.org', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'press-content-'))
    const dir = join(root, 'press/articles/waku-roadmap')
    await mkdir(dir, { recursive: true })
    await writeFile(
      join(dir, 'index.json'),
      JSON.stringify({
        schemaVersion: 1,
        slug: 'waku-roadmap',
        title: 'The Waku Roadmap',
        summary: 'A review of the roadmap',
        publishedAt: '2023-11-17T00:00:00.000Z',
        fromWakuBlog: true,
      })
    )
    await writeFile(
      join(dir, 'body.html'),
      '<p><a href="https://blog.waku.org/2023-11-17-waku-roadmap/">Roadmap</a></p>\n'
    )
    vi.stubEnv('LOGOS_CONTENT_ROOT', root)
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('hide the duplicate hero and keep their old links on the site', async () => {
    const { getBlogArticleDetail, isWakuBlogArticle } = await loadBlogContent()

    await expect(isWakuBlogArticle('waku-roadmap')).resolves.toBe(true)
    const article = await getBlogArticleDetail('waku-roadmap')
    expect(article.id).toBe('')
    expect(article.bodyHtml).toContain('href="/media/article/waku-roadmap"')
  })
})

describe('Simplecast audio', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'press-content-'))
    await mkdir(join(root, 'press/shows'), { recursive: true })
    await writeFile(
      join(root, 'press/shows/logos-state.json'),
      JSON.stringify({ schemaVersion: 1, slug: 'logos-state', title: 'Show' })
    )
    const dir = join(root, 'press/podcasts/logos-state/episode')
    await mkdir(dir, { recursive: true })
    await writeFile(
      join(dir, 'index.json'),
      JSON.stringify({
        schemaVersion: 1,
        slug: 'episode',
        title: 'Episode',
        publishedAt: '2024-01-01T00:00:00.000Z',
        show: 'logos-state',
        channels: [
          {
            name: 'Simplecast',
            url: 'https://player.simplecast.com/abc-123',
          },
        ],
      })
    )
    vi.stubEnv('LOGOS_CONTENT_ROOT', root)
    envStub.NEXT_PUBLIC_API_MODE = 'production'
  })

  afterEach(async () => {
    envStub.NEXT_PUBLIC_API_MODE = undefined
    envStub.ALLOW_SIMPLECAST_FETCH_FAILURE = false
    await rm(root, { recursive: true, force: true })
  })

  it('fails a production build without the token', async () => {
    const { getAllBlogPodcasts } = await loadBlogContent()

    await expect(getAllBlogPodcasts()).rejects.toThrow(
      /requires SIMPLECAST_ACCESS_TOKEN/
    )
  })

  it('keeps the channel without audio data when allowed', async () => {
    envStub.ALLOW_SIMPLECAST_FETCH_FAILURE = true
    const { getAllBlogPodcasts } = await loadBlogContent()

    const [episode] = await getAllBlogPodcasts()
    expect(episode?.channels).toEqual([
      { name: 'Simplecast', url: 'https://player.simplecast.com/abc-123' },
    ])
  })
})

describe('isPublishedPost', () => {
  it('keeps posts that are live and dated', async () => {
    const { isPublishedPost } = await loadBlogContent()

    expect(isPublishedPost({ isDraft: false, publishedAt: '2026-01-01' })).toBe(
      true
    )
    expect(isPublishedPost({ isDraft: true, publishedAt: '2026-01-01' })).toBe(
      false
    )
    expect(isPublishedPost({ isDraft: false, publishedAt: null })).toBe(false)
  })
})
