import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { BlogArticleDetail } from '@repo/media/content'
import { getBlogArticleDetail, getBlogSocialImage } from '@/lib/blog-content'
import { absoluteUrl } from '@/lib/metadata'

import ArticlePage, { generateMetadata } from '../page'

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    Object.assign((key: string) => key, { raw: (key: string) => key }),
}))
vi.mock('@/lib/blog-content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/blog-content')>()),
  getBlogArticleDetail: vi.fn(),
  getBlogSocialImage: vi.fn(),
  isWakuBlogArticle: async () => false,
}))
vi.mock('@/lib/media-image-manifest', () => ({
  withLocalMediaImages: (article: BlogArticleDetail) => article,
}))
vi.mock('@repo/media', () => ({
  ArticleDetailPage: () => null,
}))

const coverImage = {
  url: '/cms/uploads/cover.jpg',
  width: 1774,
  height: 887,
  alt: '',
}
const ogImage = {
  url: '/press-og/articles/interview-0123456789abcdef.jpg',
  width: 1200,
  height: 630,
  alt: '',
}

const article: BlogArticleDetail = {
  type: 'article',
  id: '165',
  slug: 'interview',
  title: 'Interview',
  summary: 'An interview.',
  publishedAt: '2026-10-26T16:00:00.000Z',
  modifiedAt: '2026-10-26T16:00:00.000Z',
  createdAt: '2026-10-26T16:00:00.000Z',
  tags: [],
  authors: [],
  coverImage,
  ogImage,
  readingTime: 1,
  toc: [],
  footnotes: [],
  relatedArticles: [],
  articlesFromSameAuthors: [],
}
const pageProps = () => ({
  params: Promise.resolve({ locale: 'en', slug: article.slug }),
})

async function expectSocialImage(url: string) {
  const metadata = await generateMetadata(pageProps())
  expect(metadata.openGraph).toMatchObject({ images: [{ url }] })
  expect(metadata.twitter).toMatchObject({ images: [url] })

  const html = renderToStaticMarkup(await ArticlePage(pageProps()))
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
  const articleJsonLd = scripts
    .map(([, body]) => JSON.parse(body!) as Record<string, unknown>)
    .find((entry) => entry['@type'] === 'Article')
  expect(articleJsonLd?.image).toBe(url)
}

beforeEach(() => {
  vi.mocked(getBlogArticleDetail).mockResolvedValue(article)
  vi.mocked(getBlogSocialImage).mockResolvedValue(ogImage)
})

describe('article social images', () => {
  it('uses the share image of the record', async () => {
    await expectSocialImage(absoluteUrl(ogImage.url))
    expect(getBlogSocialImage).toHaveBeenCalledWith({
      type: 'article',
      slug: 'interview',
    })
  })

  it('keeps the site image fallback when the record has no share image', async () => {
    vi.mocked(getBlogSocialImage).mockResolvedValue(undefined)
    const metadata = await generateMetadata(pageProps())
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: absoluteUrl('/og.jpeg') }],
    })
    const html = renderToStaticMarkup(await ArticlePage(pageProps()))
    expect(html).not.toContain('"image":')
  })
})
