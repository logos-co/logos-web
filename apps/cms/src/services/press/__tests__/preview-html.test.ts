import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { BlogArticleDetail } from '@repo/media/content'

import { withSiteLinks, withUploadImages } from '../preview-html'

const article = (overrides: Partial<BlogArticleDetail>): BlogArticleDetail => ({
  id: '1',
  slug: 'draft',
  title: 'Draft',
  summary: '',
  publishedAt: null,
  modifiedAt: null,
  createdAt: null,
  tags: [],
  authors: [],
  coverImage: null,
  type: 'article',
  readingTime: 1,
  toc: [],
  footnotes: [],
  relatedArticles: [],
  articlesFromSameAuthors: [],
  ...overrides,
})

describe('press preview html', () => {
  it('points uploads at the Payload file URL', () => {
    const post = withUploadImages(
      article({
        coverImage: {
          url: '/cms/uploads/cover.png',
          alt: '',
          width: 10,
          height: 10,
          srcSet: '/media-images/cover-750.webp 750w',
        },
        bodyHtml:
          '<figure class="image"><img src="/cms/uploads/a.png" alt=""></figure><img src="/cms/uploads/other.png">',
      }),
      {
        '/cms/uploads/cover.png': '/api/media/file/cover.png',
        '/cms/uploads/a.png': '/api/media/file/a.png',
      },
      'http://localhost:3001'
    )
    assert.equal(
      post.coverImage?.url,
      'http://localhost:3001/api/media/file/cover.png'
    )
    assert.equal(post.coverImage?.srcSet, undefined)
    assert.equal(
      post.bodyHtml,
      '<figure class="image"><img src="http://localhost:3001/api/media/file/a.png" alt=""></figure><img src="/cms/uploads/other.png">'
    )
  })

  it('sends site links to the web origin and keeps fragments', () => {
    const post = withSiteLinks(
      article({
        bodyHtml:
          '<a href="/media/article/other">x</a><a href="#fnt-1">1</a><a href="//cdn.example/x">y</a><a href="https://example.com">z</a>',
        footnotes: [
          {
            id: '1',
            index: 1,
            refId: 'fntref-1',
            refValue: '[1]',
            valueHTML: '<a class="footnote" href="/rfp">rfp</a>',
            valueText: 'rfp',
          },
        ],
      }),
      'https://logos.co'
    )
    assert.equal(
      post.bodyHtml,
      '<a href="https://logos.co/media/article/other">x</a><a href="#fnt-1">1</a><a href="//cdn.example/x">y</a><a href="https://example.com">z</a>'
    )
    assert.equal(
      post.footnotes[0]?.valueHTML,
      '<a class="footnote" href="https://logos.co/rfp">rfp</a>'
    )
  })
})
