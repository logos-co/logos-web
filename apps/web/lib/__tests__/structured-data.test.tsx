import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { JsonLd } from '@/components/seo/json-ld'
import siteConfig from '@/constants/site-config'
import {
  createArticleJsonLd,
  createBreadcrumbListJsonLd,
  createCollectionPageJsonLd,
  createOrganizationJsonLd,
  createPodcastEpisodeJsonLd,
  createPodcastSeriesJsonLd,
  createWebSiteJsonLd,
} from '@/lib/structured-data'

const BASE_URL = siteConfig.url.replace(/\/+$/, '')

describe('structured data', () => {
  it('builds the canonical Logos organisation entity', () => {
    expect(createOrganizationJsonLd()).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Logos',
      url: BASE_URL,
      logo: `${BASE_URL}/apple-touch-icon.png`,
    })
  })

  it('lists every configured social profile as sameAs', () => {
    // "Logos" collides with the common noun for logo design, so these are the
    // signals that tell Google which entity the site belongs to. Discord was
    // configured in settings.json but never reached the graph.
    const { sameAs } = createOrganizationJsonLd() as { sameAs: string[] }

    expect(sameAs).toEqual(
      expect.arrayContaining([
        expect.stringContaining('twitter.com'),
        expect.stringContaining('youtube.com'),
        expect.stringContaining('github.com'),
        expect.stringContaining('discord'),
      ])
    )
  })

  it('builds a WebSite entity published by the organisation', () => {
    expect(createWebSiteJsonLd()).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${BASE_URL}/#website`,
      url: BASE_URL,
      name: 'Logos',
      inLanguage: 'en',
      publisher: { '@id': `${BASE_URL}/#organization` },
    })
  })

  it('links the WebSite publisher to the Organization node id', () => {
    const organisation = createOrganizationJsonLd() as { '@id': string }
    const website = createWebSiteJsonLd() as {
      publisher: { '@id': string }
    }

    expect(website.publisher['@id']).toBe(organisation['@id'])
  })

  it('builds ordered canonical breadcrumb URLs', () => {
    expect(
      createBreadcrumbListJsonLd(
        [
          { name: 'Logos', path: '/' },
          { name: 'Technology Stack', path: '/technology-stack' },
          { name: 'Storage', path: '/technology-stack/storage' },
        ],
        'en'
      )
    ).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Logos',
          item: `${BASE_URL}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Technology Stack',
          item: `${BASE_URL}/technology-stack`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Storage',
          item: `${BASE_URL}/technology-stack/storage`,
        },
      ],
    })
  })

  it('builds a media article published by the organisation node', () => {
    const organisation = createOrganizationJsonLd() as { '@id': string }
    const article = createArticleJsonLd({
      path: '/media/article/june-2026',
      headline: 'State of the Logos Network: June 2026',
      description: 'Monthly roundup',
      image: 'https://cms-press.logos.co/uploads/cover.png',
      datePublished: '2026-07-01T00:00:00.000Z',
      dateModified: null,
      authors: ['Jarrad Hope'],
    })

    expect(article).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'State of the Logos Network: June 2026',
      description: 'Monthly roundup',
      url: `${BASE_URL}/media/article/june-2026`,
      image: 'https://cms-press.logos.co/uploads/cover.png',
      datePublished: '2026-07-01T00:00:00.000Z',
      dateModified: '2026-07-01T00:00:00.000Z',
      author: [{ '@type': 'Person', name: 'Jarrad Hope' }],
      inLanguage: 'en',
      isPartOf: { '@id': `${BASE_URL}/#website` },
      publisher: {
        '@type': 'Organization',
        '@id': organisation['@id'],
        name: 'Logos',
        url: BASE_URL,
        logo: `${BASE_URL}/apple-touch-icon.png`,
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `${BASE_URL}/media/article/june-2026`,
      },
    })
  })

  it('writes date-only CMS values as full timestamps', () => {
    // Rich Results flags bare dates as invalid datetimes without a timezone.
    const article = createArticleJsonLd({
      path: '/media/article/anonymous-block-proposers',
      headline: 'Anonymous Block Proposers',
      description: '',
      datePublished: '2026-03-24',
      dateModified: '2026-03-25',
      authors: [],
    })
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: '2024-09-18',
    })

    expect(article.datePublished).toBe('2026-03-24T00:00:00.000Z')
    expect(article.dateModified).toBe('2026-03-25T00:00:00.000Z')
    expect(episode.datePublished).toBe('2024-09-18T00:00:00.000Z')
  })

  it('drops dates the CMS stored in an unreadable format', () => {
    const article = createArticleJsonLd({
      path: '/media/article/broken',
      headline: 'Broken',
      description: '',
      datePublished: 'not a date',
      dateModified: null,
      authors: [],
    })

    expect(article.datePublished).toBeUndefined()
    expect(article.dateModified).toBeUndefined()
  })

  it('credits a house byline to the organisation, not to a person', () => {
    // The CMS signs about a third of the articles "Logos" or "Logos Team". A
    // Person of that name is an entity that does not exist.
    const { author } = createArticleJsonLd({
      path: '/media/article/june-2026',
      headline: 'June 2026',
      description: '',
      datePublished: null,
      dateModified: null,
      authors: ['Logos', 'Logos Team', 'Jarrad Hope'],
    })

    const house = {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Logos',
      url: BASE_URL,
    }
    expect(author).toEqual([
      house,
      house,
      { '@type': 'Person', name: 'Jarrad Hope' },
    ])
  })

  it('adds the tags and reading time an article has', () => {
    const article = createArticleJsonLd({
      path: '/media/article/june-2026',
      headline: 'June 2026',
      description: '',
      datePublished: null,
      dateModified: null,
      authors: [],
      keywords: ['Privacy', 'Governance'],
      readingTimeMinutes: 7,
    })

    expect(article).toMatchObject({
      keywords: ['Privacy', 'Governance'],
      timeRequired: 'PT7M',
    })
  })

  it('leaves out tags and reading time an article does not have', () => {
    const article = createArticleJsonLd({
      path: '/media/article/june-2026',
      headline: 'June 2026',
      description: '',
      datePublished: null,
      dateModified: null,
      authors: [],
      keywords: [],
      readingTimeMinutes: 0,
    })

    expect(article.keywords).toBeUndefined()
    expect(article.timeRequired).toBeUndefined()
  })

  it('builds a podcast episode that belongs to its series', () => {
    expect(
      createPodcastEpisodeJsonLd({
        path: '/media/podcasts/logos-state/federico-ast-kleros',
        name: 'Federico Ast, Kleros',
        description: 'Decentralised arbitration',
        image: null,
        datePublished: '2024-09-18T00:00:00.000Z',
        episodeNumber: 63,
        series: {
          slug: 'logos-state',
          name: 'Logos Podcast',
          path: '/media/podcasts',
          feedPath: '/rss/logos-state.xml',
        },
      })
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'PodcastEpisode',
      name: 'Federico Ast, Kleros',
      description: 'Decentralised arbitration',
      url: `${BASE_URL}/media/podcasts/logos-state/federico-ast-kleros`,
      image: undefined,
      inLanguage: 'en',
      datePublished: '2024-09-18T00:00:00.000Z',
      episodeNumber: 63,
      duration: undefined,
      associatedMedia: undefined,
      partOfSeries: {
        '@type': 'PodcastSeries',
        '@id': `${BASE_URL}/media/podcasts#logos-state`,
        name: 'Logos Podcast',
        url: `${BASE_URL}/media/podcasts`,
        webFeed: `${BASE_URL}/rss/logos-state.xml`,
      },
    })
  })

  it('points an episode at its audio file and says how long it runs', () => {
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/federico-ast-kleros',
      name: 'Federico Ast, Kleros',
      description: '',
      datePublished: null,
      audio: { url: 'https://cdn.example/ep.mp3', durationSeconds: 3435 },
    })

    expect(episode).toMatchObject({
      duration: 'PT57M15S',
      associatedMedia: {
        '@type': 'AudioObject',
        contentUrl: 'https://cdn.example/ep.mp3',
        duration: 'PT57M15S',
      },
    })
  })

  it.each([
    [59, 'PT59S'],
    [59.6, 'PT1M'],
    [3600, 'PT1H'],
    [3725.4, 'PT1H2M5S'],
  ])('writes %s seconds as the ISO 8601 duration %s', (seconds, expected) => {
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: null,
      audio: { url: 'https://cdn.example/ep.mp3', durationSeconds: seconds },
    })

    expect(episode.duration).toBe(expected)
  })

  it('leaves out a duration that rounds to nothing', () => {
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: null,
      audio: { url: 'https://cdn.example/ep.mp3', durationSeconds: 0.4 },
    })

    expect(episode.duration).toBeUndefined()
  })

  it('keeps two shows on one listing page as two series', () => {
    const seriesId = (slug: string) =>
      (
        createPodcastEpisodeJsonLd({
          path: `/media/podcasts/${slug}/episode`,
          name: 'Episode',
          description: '',
          datePublished: null,
          series: { slug, name: slug, path: '/media/podcasts' },
        }) as { partOfSeries: { '@id': string } }
      ).partOfSeries['@id']

    expect(seriesId('logos-state')).not.toBe(seriesId('hashing-it-out'))
  })

  it('leaves the duration out when the audio has none', () => {
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: null,
      audio: { url: 'https://cdn.example/ep.mp3' },
    })

    expect(episode.duration).toBeUndefined()
    expect(JSON.stringify(episode)).not.toContain('duration')
  })

  it('builds the podcast series with the same id its episodes point at', () => {
    const series = createPodcastSeriesJsonLd({
      path: '/media/podcasts',
      slug: 'logos-state',
      name: 'Logos Podcast',
      description: 'A biweekly interview show.',
      feedPath: '/rss/logos-state.xml',
    })
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: null,
      series: {
        slug: 'logos-state',
        name: 'Logos Podcast',
        path: '/media/podcasts',
        feedPath: '/rss/logos-state.xml',
      },
    }) as { partOfSeries: { '@id': string } }

    expect(series).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'PodcastSeries',
      '@id': episode.partOfSeries['@id'],
      name: 'Logos Podcast',
      description: 'A biweekly interview show.',
      url: `${BASE_URL}/media/podcasts`,
      webFeed: `${BASE_URL}/rss/logos-state.xml`,
      inLanguage: 'en',
      publisher: { '@id': `${BASE_URL}/#organization` },
    })
  })

  it('lists the newest posts of a collection page in order', () => {
    const items = Array.from({ length: 25 }, (_, index) => ({
      name: `Post ${index + 1}`,
      path: `/media/article/post-${index + 1}`,
    }))
    const page = createCollectionPageJsonLd({
      path: '/media/articles',
      name: 'Articles',
      description: 'Essays and news.',
      items,
    }) as {
      mainEntity: { itemListElement: Array<Record<string, unknown>> }
    }

    expect(page).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Articles',
      description: 'Essays and news.',
      url: `${BASE_URL}/media/articles`,
      isPartOf: { '@id': `${BASE_URL}/#website` },
      mainEntity: { '@type': 'ItemList' },
    })
    expect(page.mainEntity.itemListElement).toHaveLength(20)
    expect(page.mainEntity.itemListElement[1]).toEqual({
      '@type': 'ListItem',
      position: 2,
      name: 'Post 2',
      url: `${BASE_URL}/media/article/post-2`,
    })
  })

  it('leaves the series out of an episode that has no show', () => {
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: null,
    })

    expect(episode.partOfSeries).toBeUndefined()
    expect(JSON.stringify(episode)).not.toContain('datePublished')
  })

  it('leaves out a description the CMS holds no text for', () => {
    // An empty string is still a claim about the page; search engines read it
    // as a description that says nothing.
    const article = createArticleJsonLd({
      path: '/media/article/browser-betrayed-you',
      headline: 'Your Browser Betrayed You',
      description: ' \u00A0 ',
      datePublished: null,
      dateModified: null,
      authors: [],
    })
    const episode = createPodcastEpisodeJsonLd({
      path: '/media/podcasts/logos-state/episode',
      name: 'Episode',
      description: '',
      datePublished: null,
    })

    expect(JSON.stringify(article)).not.toContain('"description"')
    expect(JSON.stringify(episode)).not.toContain('"description"')
  })

  it('keeps a description that has text, trimmed', () => {
    const article = createArticleJsonLd({
      path: '/media/article/june-2026',
      headline: 'June 2026',
      description: ' Monthly roundup ',
      datePublished: null,
      dateModified: null,
      authors: [],
    })

    expect(article.description).toBe('Monthly roundup')
  })

  it('escapes markup that could terminate the JSON-LD script', () => {
    const html = renderToStaticMarkup(
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Thing',
          name: '</script><script>alert(1)</script>',
        }}
      />
    )

    expect(html).not.toContain('</script><script>alert(1)</script>')
    expect(html).toContain('\\u003c/script>')
  })
})
