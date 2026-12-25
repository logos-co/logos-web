import { describe, expect, it } from 'vitest'

import type { BlogArticleDetail, BlogPodcastDetail } from '@repo/media/content'
import { buildAtomDocument, buildRssDocument } from '@/lib/media-feeds'

const article = (overrides: Partial<BlogArticleDetail> = {}) =>
  ({
    type: 'article',
    id: '135',
    slug: 'june-2026',
    title: 'State of the Logos Network: June 2026',
    summary: 'Roundup & news',
    publishedAt: '2026-07-01T00:00:00.000Z',
    modifiedAt: null,
    tags: [],
    authors: [],
    ...overrides,
  }) as BlogArticleDetail

const podcast = (overrides: Partial<BlogPodcastDetail> = {}) =>
  ({
    type: 'podcast',
    id: '63',
    slug: 'federico-ast-kleros',
    showSlug: 'logos-state',
    title: 'Federico Ast, Kleros',
    description: 'Arbitration',
    publishedAt: '2024-09-18T00:00:00.000Z',
    modifiedAt: null,
    tags: [],
    authors: [],
    channels: [
      {
        name: 'simplecast',
        url: '',
        data: { audioFileUrl: 'https://cdn.example/ep.mp3' },
      },
    ],
    ...overrides,
  }) as BlogPodcastDetail

const rss = (posts: Array<BlogArticleDetail | BlogPodcastDetail>) =>
  buildRssDocument({
    title: 'Logos Media',
    description: 'Articles',
    feedPath: '/rss/main.xml',
    posts,
  })

describe('buildRssDocument', () => {
  it('keeps the legacy blog guid so subscribers do not see repeats', () => {
    // blog.logos.co published the CMS post id as a non-permalink guid; readers
    // dedupe on it, so a new guid would resurface every post after the 301.
    expect(rss([article()])).toContain('<guid isPermaLink="false">135</guid>')
  })

  it('links each item to its logos.co media page', () => {
    const xml = rss([article(), podcast()])

    expect(xml).toContain(
      '<link>https://logos.co/media/article/june-2026</link>'
    )
    expect(xml).toContain(
      '<link>https://logos.co/media/podcasts/logos-state/federico-ast-kleros</link>'
    )
  })

  it('falls back to the page URL when a post has no id', () => {
    expect(rss([article({ id: '' })])).toContain(
      '<guid isPermaLink="true">https://logos.co/media/article/june-2026</guid>'
    )
  })

  it('attaches the episode audio as an enclosure with the required length', () => {
    // RSS 2.0 requires `length`. The CMS does not store the file size, and the
    // RSS Best Practices Profile says to send 0 when it is unknown.
    expect(rss([podcast()])).toContain(
      '<enclosure url="https://cdn.example/ep.mp3" length="0" type="audio/mpeg"/>'
    )
  })

  it('types the enclosure from the audio file extension', () => {
    const xml = rss([
      podcast({
        channels: [
          {
            name: 'apple',
            url: '',
            data: { audioFileUrl: 'https://cdn.example/ep.m4a?source=feed' },
          },
        ],
      }),
    ])

    expect(xml).toContain(
      '<enclosure url="https://cdn.example/ep.m4a?source=feed" length="0" type="audio/x-m4a"/>'
    )
  })

  it('falls back to MP3 for an audio URL with no known extension', () => {
    const xml = rss([
      podcast({
        channels: [
          {
            name: 'anchor',
            url: '',
            data: { audioFileUrl: 'https://cdn.example/play?id=1&v=2' },
          },
        ],
      }),
    ])

    expect(xml).toContain(
      '<enclosure url="https://cdn.example/play?id=1&amp;v=2" length="0" type="audio/mpeg"/>'
    )
  })

  it('leaves out a date the CMS sent in an unreadable form', () => {
    const xml = rss([article({ publishedAt: 'soon', modifiedAt: null })])

    expect(xml).not.toContain('<pubDate>')
    expect(xml).not.toContain('<lastBuildDate>')
    expect(xml).not.toContain('Invalid Date')
  })

  it('declares its own URL so readers can find the feed again', () => {
    const xml = rss([article()])

    expect(xml).toContain('xmlns:atom="http://www.w3.org/2005/Atom"')
    expect(xml).toContain(
      '<atom:link href="https://logos.co/rss/main.xml" rel="self" type="application/rss+xml"/>'
    )
  })

  it('dates the channel by its most recently changed post', () => {
    const xml = rss([
      article({ publishedAt: '2026-07-01T00:00:00.000Z' }),
      article({
        id: '134',
        slug: 'may-2026',
        publishedAt: '2026-06-01T00:00:00.000Z',
        modifiedAt: '2026-07-04',
      }),
    ])

    expect(xml).toContain(
      '<lastBuildDate>Sat, 04 Jul 2026 00:00:00 GMT</lastBuildDate>'
    )
  })

  it('leaves the channel undated when it has no posts', () => {
    expect(rss([])).not.toContain('<lastBuildDate>')
  })

  it('credits authors and lists tags on each item', () => {
    const xml = rss([
      article({
        authors: [
          { id: '1', name: 'Jarrad Hope' },
          { id: '2', name: 'Peter & Co' },
        ],
        tags: [{ id: '7', name: 'Privacy' }],
      }),
    ])

    expect(xml).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"')
    expect(xml).toContain(
      '<dc:creator>Jarrad Hope</dc:creator><dc:creator>Peter &amp; Co</dc:creator>'
    )
    expect(xml).toContain('<category>Privacy</category>')
  })

  it('links the channel to the media page unless told otherwise', () => {
    expect(rss([article()])).toContain(
      '<channel><title>Logos Media</title><link>https://logos.co/media</link>'
    )

    const showFeed = buildRssDocument({
      title: 'Logos Podcast',
      description: 'Episodes',
      feedPath: '/rss/logos-state.xml',
      sitePath: '/media/podcasts',
      posts: [podcast()],
    })

    expect(showFeed).toContain(
      '<channel><title>Logos Podcast</title><link>https://logos.co/media/podcasts</link>'
    )
  })

  it('escapes text and dates each item', () => {
    const xml = rss([article()])

    expect(xml).toContain('<description>Roundup &amp; news</description>')
    expect(xml).toContain('<pubDate>Wed, 01 Jul 2026 00:00:00 GMT</pubDate>')
    expect(xml).toMatch(/^<\?xml[^>]*\?><rss /)
  })

  it('drops characters XML cannot carry, which would break the whole feed', () => {
    const xml = rss([
      article({
        title: 'Bell\u0007 and backspace\u0008',
        summary: 'Line one\nLine\ttwo \uFFFE\uD800 caf\u00E9 \u{1F512}',
        authors: [{ id: '1', name: 'Ada\u000B Lovelace' }],
        tags: [{ id: '7', name: 'priv\u001Facy' }],
      }),
    ])

    expect(xml).toContain('<title>Bell and backspace</title>')
    expect(xml).toContain(
      '<description>Line one\nLine\ttwo  caf\u00E9 \u{1F512}</description>'
    )
    expect(xml).toContain('<dc:creator>Ada Lovelace</dc:creator>')
    expect(xml).toContain('<category>privacy</category>')
  })
})

describe('buildAtomDocument', () => {
  it('writes date-only CMS values as full Atom timestamps', () => {
    const xml = buildAtomDocument([
      article({ modifiedAt: '2026-09-15', publishedAt: '2026-09-14' }),
    ])

    expect(xml).toContain('<updated>2026-09-15T00:00:00.000Z</updated>')
    expect(xml).not.toContain('<updated>2026-09-15</updated>')
  })

  it('uses the newest post as the feed update time', () => {
    const xml = buildAtomDocument([
      article({ modifiedAt: '2026-07-03T00:00:00.000Z' }),
      podcast(),
    ])

    expect(xml).toMatch(
      /^<\?xml[^>]*\?><feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom"><id>https:\/\/logos\.co\/media<\/id><title>Logos Media<\/title>/
    )
    expect(xml).toContain('<updated>2026-07-03T00:00:00.000Z</updated><author>')
    expect(xml).toContain(
      '<entry><id>https://logos.co/media/article/june-2026</id>'
    )
  })

  it('dates the feed by its most recently changed post, wherever it sits', () => {
    const xml = buildAtomDocument([
      article({ publishedAt: '2026-07-01T00:00:00.000Z' }),
      article({
        id: '134',
        slug: 'may-2026',
        publishedAt: '2026-06-01T00:00:00.000Z',
        modifiedAt: '2026-07-04',
      }),
    ])

    expect(xml).toContain(
      '<updated>2026-07-04T00:00:00.000Z</updated><author><name>Logos</name></author>'
    )
  })

  it('still builds when the CMS sent an unreadable date', () => {
    const xml = buildAtomDocument([
      article({ publishedAt: 'soon', modifiedAt: null }),
    ])

    expect(xml).not.toContain('<published>')
    expect(xml).toContain('<updated>1970-01-01T00:00:00.000Z</updated>')
  })

  it('names a feed author and its own URL, as Atom requires', () => {
    const xml = buildAtomDocument([article()])

    expect(xml).toContain('<author><name>Logos</name></author>')
    expect(xml).toContain(
      '<link rel="self" type="application/atom+xml" href="https://logos.co/atom.xml"/>'
    )
    expect(xml).toContain(
      '<link rel="alternate" type="text/html" href="https://logos.co/media"/>'
    )
  })

  it('gives each entry its publication date, authors and tags', () => {
    const xml = buildAtomDocument([
      article({
        publishedAt: '2026-09-14',
        modifiedAt: '2026-09-15',
        authors: [{ id: '1', name: 'Hope & Sons' }],
        tags: [{ id: '7', name: 'Privacy & Law' }],
      }),
    ])

    expect(xml).toContain('<published>2026-09-14T00:00:00.000Z</published>')
    expect(xml).toContain('<author><name>Hope &amp; Sons</name></author>')
    expect(xml).toContain('<category term="Privacy &amp; Law"/>')
  })

  it('drops characters XML cannot carry from entries too', () => {
    const xml = buildAtomDocument([
      article({ title: 'Form\u000C feed', summary: 'Null\u0000 byte' }),
    ])

    expect(xml).toContain('<title>Form feed</title>')
    expect(xml).toContain('<summary>Null byte</summary>')
  })
})
