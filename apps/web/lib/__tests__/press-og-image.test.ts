import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  buildPressOgInputs,
  emptyPressOgManifest,
  formatPressOgDate,
  getPressOgImage,
  pressOgImagePath,
  pressOgInputsHash,
  pressOgRecordKey,
  pressOgSourceImage,
  readPressOgManifest,
  truncatePressOgTitle,
  type PressOgManifest,
  type PressOgRecord,
} from '@/lib/press-og-image'

const cover = {
  src: '/cms/uploads/cover.jpg',
  alt: 'Cover',
  width: 1600,
  height: 900,
}

const article: PressOgRecord = {
  slug: 'private-by-default',
  title: 'Private by default',
  publishedAt: '2026-10-02T00:00:00.000Z',
  authors: ['logos', 'jarrad-hope'],
  coverImage: cover,
}

const authors = [
  { slug: 'logos', name: 'Logos' },
  { slug: 'jarrad-hope', name: 'Jarrad Hope' },
]

const articleRef = { type: 'article', slug: 'private-by-default' } as const
const episodeRef = {
  type: 'episode',
  show: 'logos-state',
  slug: 'sovereign-cities',
} as const

const image = { src: cover.src, sha256: 'a'.repeat(64) }

describe('buildPressOgInputs', () => {
  it('maps an article to the article content type and author names', () => {
    expect(
      buildPressOgInputs({ ref: articleRef, record: article, authors, image })
    ).toEqual({
      contentType: 'article',
      title: 'Private by default',
      date: '2026-10-02T00:00:00.000Z',
      authors: ['Logos', 'Jarrad Hope'],
      pagePath: '/article/private-by-default',
      image,
    })
  })

  it('maps an episode to the podcast content type and episode path', () => {
    const inputs = buildPressOgInputs({
      ref: episodeRef,
      record: { ...article, slug: 'sovereign-cities' },
      authors,
      image: null,
    })
    expect(inputs.contentType).toBe('podcast')
    expect(inputs.pagePath).toBe('/podcasts/sovereign-cities')
  })
})

describe('pressOgSourceImage', () => {
  const logo = { ...cover, src: '/cms/uploads/logo.png' }
  const show = {
    schemaVersion: 1 as const,
    slug: 'logos-state',
    title: 'Logos Podcast',
    description: '',
    hosts: [],
    logo,
  }

  it('prefers the cover image', () => {
    expect(pressOgSourceImage(article, show)).toBe(cover)
  })

  it('falls back to the show logo', () => {
    expect(
      pressOgSourceImage({ ...article, coverImage: undefined }, show)
    ).toBe(logo)
  })
})

describe('pressOgInputsHash', () => {
  const inputs = buildPressOgInputs({
    ref: articleRef,
    record: article,
    authors,
    image,
  })
  const hash = pressOgInputsHash(inputs, 'renderer-1')

  it('is stable for the same inputs', () => {
    expect(pressOgInputsHash({ ...inputs }, 'renderer-1')).toBe(hash)
    expect(hash).toMatch(/^[0-9a-f]{16}$/)
  })

  it.each([
    ['title', { ...inputs, title: 'Public by default' }],
    ['date', { ...inputs, date: '2026-10-03T00:00:00.000Z' }],
    ['authors', { ...inputs, authors: ['Logos'] }],
    ['image bytes', { ...inputs, image: { ...image, sha256: 'b'.repeat(64) } }],
    [
      'image path',
      { ...inputs, image: { ...image, src: '/cms/uploads/x.jpg' } },
    ],
    ['no image', { ...inputs, image: null }],
    ['content type', { ...inputs, contentType: 'podcast' as const }],
  ])('changes with the %s', (_, changed) => {
    expect(pressOgInputsHash(changed, 'renderer-1')).not.toBe(hash)
  })

  it('changes with the renderer', () => {
    expect(pressOgInputsHash(inputs, 'renderer-2')).not.toBe(hash)
  })
})

describe('pressOgImagePath', () => {
  it('keys articles and episodes by record', () => {
    expect(pressOgImagePath(articleRef, 'abc')).toBe(
      '/press-og/articles/private-by-default-abc.jpg'
    )
    expect(pressOgImagePath(episodeRef, 'abc')).toBe(
      '/press-og/podcasts/logos-state/sovereign-cities-abc.jpg'
    )
  })
})

describe('getPressOgImage', () => {
  const manifest: PressOgManifest = {
    schemaVersion: 1,
    images: {
      [pressOgRecordKey(articleRef)]: {
        src: '/press-og/articles/private-by-default-abc.jpg',
        hash: 'abc',
      },
    },
  }

  it('returns the record ogImage when set', () => {
    const ogImage = { ...cover, src: '/cms/uploads/og.jpg', caption: 'x' }
    expect(
      getPressOgImage(articleRef, { ...article, ogImage }, manifest)
    ).toEqual({
      src: '/cms/uploads/og.jpg',
      alt: 'Cover',
      width: 1600,
      height: 900,
    })
  })

  it('returns the generated image otherwise', () => {
    expect(getPressOgImage(articleRef, article, manifest)).toEqual({
      src: '/press-og/articles/private-by-default-abc.jpg',
      alt: 'Private by default',
      width: 1200,
      height: 630,
    })
  })

  it('returns nothing when no image was generated', () => {
    expect(getPressOgImage(episodeRef, article, manifest)).toBeUndefined()
  })
})

describe('readPressOgManifest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'press-og-'))

  it('treats a missing manifest as empty', () => {
    expect(readPressOgManifest(join(dir, 'missing.json'))).toEqual(
      emptyPressOgManifest()
    )
  })

  it('rejects a manifest that does not parse', () => {
    const path = join(dir, 'bad.json')
    writeFileSync(path, JSON.stringify({ schemaVersion: 2, images: {} }))
    expect(() => readPressOgManifest(path)).toThrow()
  })
})

describe('formatting', () => {
  it('formats dates in UTC as "08 Oct 2026"', () => {
    expect(formatPressOgDate('2026-10-08')).toBe('08 Oct 2026')
    expect(formatPressOgDate('2026-09-03T23:30:00.000Z')).toBe('03 Sep 2026')
    expect(formatPressOgDate('not a date')).toBeNull()
  })

  it('truncates titles of 66 characters or more', () => {
    const title =
      'Mitigating Hazards from Inside and Outside Transactions with PriFi'
    expect(title).toHaveLength(66)
    expect(truncatePressOgTitle(title)).toBe(`${title}...`)
    expect(truncatePressOgTitle('Short')).toBe('Short')
  })
})
