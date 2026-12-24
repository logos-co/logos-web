import { afterEach, describe, expect, test, vi } from 'vitest'

const originalEnv = { ...process.env }

const loadWithApiMode = async (
  apiMode: string,
  vercelEnv?: string,
  vercelUrl?: string
) => {
  vi.resetModules()
  process.env = {
    ...originalEnv,
    NEXT_PUBLIC_API_MODE: apiMode,
    VERCEL_ENV: vercelEnv,
    VERCEL_URL: vercelUrl,
  }
  return {
    robots: (await import('../../app/robots')).default,
    metadata: await import('../metadata'),
  }
}

afterEach(() => {
  vi.resetModules()
  process.env = { ...originalEnv }
})

describe('robots.txt', () => {
  test('invites crawlers and advertises the sitemap in production', async () => {
    const { robots } = await loadWithApiMode('production')
    const result = robots()

    expect(result.rules).toMatchObject({ userAgent: '*', allow: '/' })
    expect(result.sitemap).toMatch(/\/sitemap\.xml$/)
  })

  test.each(['staging', 'development'])(
    'closes %s to crawlers and withholds the sitemap',
    async (mode) => {
      const { robots } = await loadWithApiMode(mode)
      const result = robots()

      // dev.logos.co builds the same pages from the same content, so leaving
      // it crawlable makes it a near-complete duplicate of production.
      expect(result.rules).toMatchObject({ userAgent: '*', disallow: '/' })
      expect(result.sitemap).toBeUndefined()
    }
  )
})

describe('default metadata envelope', () => {
  test('falls back to the site title and description across every channel', async () => {
    const { metadata } = await loadWithApiMode('production')
    const result = await metadata.createDefaultMetadata({ locale: 'en' })

    // A page that omits both fields used to ship empty Twitter tags and an
    // empty OG image alt, because those read the raw arguments rather than the
    // resolved fallbacks.
    expect(result.twitter).toMatchObject({
      title: result.title,
      description: result.description,
    })

    const [ogImage] = (result.openGraph as { images: { alt: string }[] }).images
    expect(ogImage.alt).toBe(result.title)
    expect(ogImage.alt).not.toBe('')
  })

  test('keeps explicit page values when they are given', async () => {
    const { metadata } = await loadWithApiMode('production')
    const result = await metadata.createDefaultMetadata({
      locale: 'en',
      title: 'Basecamp',
      description: 'Run a node from your desktop.',
    })

    expect(result.twitter).toMatchObject({
      title: 'Basecamp',
      description: 'Run a node from your desktop.',
    })
  })
})

describe('brandTitle', () => {
  test.each([
    ['Ideas', 'Ideas | Logos'],
    ['Atomic Swaps with LEZ', 'Atomic Swaps with LEZ | Logos'],
    ['Logos Zines', 'Logos Zines'],
    ['2024 Year in Review | Logos', '2024 Year in Review | Logos'],
  ])('names the site once in %s', async (title, expected) => {
    const { metadata } = await loadWithApiMode('production')

    expect(metadata.brandTitle(title)).toBe(expected)
  })
})

describe('truncateDescription', () => {
  const long =
    'Jarrad Hope sits down with Stella Assange, lawyer and human rights defender, for an in-depth conversation about Wikileaks, the role technology has played in shaping the global landscape, and what comes next.'

  test('cuts a long description at a word, within the search snippet length', async () => {
    const { metadata } = await loadWithApiMode('production')
    const description = metadata.truncateDescription(long)

    expect(description.length).toBeLessThanOrEqual(160)
    expect(description.endsWith('…')).toBe(true)
    expect(long.startsWith(description.slice(0, -1))).toBe(true)
    expect(long[description.length - 1]).toBe(' ')
  })

  test('leaves a description that is exactly at the limit alone', async () => {
    const { metadata } = await loadWithApiMode('production')
    const atLimit = `${'word '.repeat(31)}words`

    expect(atLimit).toHaveLength(160)
    expect(metadata.truncateDescription(atLimit)).toBe(atLimit)
    expect(metadata.truncateDescription(`${atLimit} more`)).toHaveLength(155)
  })

  test('drops the punctuation left hanging before the ellipsis', async () => {
    const { metadata } = await loadWithApiMode('production')

    expect(metadata.truncateDescription('One two, three four', 10)).toBe(
      'One two…'
    )
  })

  test('cuts text that has no usable space without splitting a character', async () => {
    const { metadata } = await loadWithApiMode('production')
    const result = metadata.truncateDescription(`See ${'😀'.repeat(40)}`, 20)

    expect(Array.from(result)).toHaveLength(20)
    expect(result.endsWith('😀…')).toBe(true)
  })

  test('collapses stray whitespace and leaves a short description whole', async () => {
    const { metadata } = await loadWithApiMode('production')

    expect(
      metadata.truncateDescription('Run a node  from your\n desktop. ')
    ).toBe('Run a node from your desktop.')
  })
})

describe('social tags', () => {
  test('uses a full Open Graph locale and names the X account', async () => {
    const { metadata } = await loadWithApiMode('production')
    const result = await metadata.createDefaultMetadata({ locale: 'en' })

    // Open Graph locales are language_TERRITORY; a bare `en` is not valid.
    expect(result.openGraph).toMatchObject({ locale: 'en_GB' })
    expect(result.twitter).toMatchObject({
      site: '@logos_network',
      creator: '@logos_network',
    })
  })
})

describe('social card URLs', () => {
  const host = 'logos-preview-example.vercel.app'
  const preview = `https://${host}`
  const path = '/case-studies/muster'

  test.each([
    [undefined, `${preview}/og.jpeg`],
    ['/images/muster/cover.jpg', `${preview}/images/muster/cover.jpg`],
    ['https://logos.co/og.jpeg?v=2', `${preview}/og.jpeg?v=2`],
    [
      'https://cms-press.logos.co/cover.jpg',
      'https://cms-press.logos.co/cover.jpg',
    ],
  ])(
    'resolves %s for the current preview deployment',
    async (url, expected) => {
      const { metadata } = await loadWithApiMode('staging', 'preview', host)
      const result = await metadata.createDefaultMetadata({
        locale: 'en',
        path,
        image: url ? { url } : undefined,
      })

      expect(result.openGraph).toMatchObject({
        url: `${preview}${path}`,
        images: [{ url: expected }],
      })
      expect(result.twitter).toMatchObject({ images: [expected] })
      expect(result.alternates?.canonical).toBe(`https://logos.co${path}`)
      expect(result.robots).toMatchObject({ index: false })
    }
  )

  test.each([
    ['production', host],
    [undefined, undefined],
    ['preview', undefined],
  ])(
    'uses the canonical origin for %s without a preview origin',
    async (mode, host) => {
      const { metadata } = await loadWithApiMode('production', mode, host)
      const result = await metadata.createDefaultMetadata({
        locale: 'en',
        path,
      })

      expect(result.openGraph).toMatchObject({
        url: `https://logos.co${path}`,
        images: [{ url: 'https://logos.co/og.jpeg' }],
      })
      expect(result.twitter).toMatchObject({
        images: ['https://logos.co/og.jpeg'],
      })
      expect(result.alternates?.canonical).toBe(`https://logos.co${path}`)
    }
  )
})
