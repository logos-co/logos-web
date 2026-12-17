import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { Payload } from 'payload'

import { seedRichText } from '@/services/press/html-sources'

import { findPreviousPublished, htmlFileChange } from '../press-records'
import { buildPressArticleChanges } from '../save-press-article-as-pr'
import { buildPressEpisodeChanges } from '../save-press-episode-as-pr'

const media = new Map([
  [
    '3',
    {
      publicPath: '/cms/uploads/cover.webp',
      alt: 'Cover',
      width: 1200,
      height: 630,
    },
  ],
])
const resolved = {
  authors: ['jarrad-hope'],
  tags: ['privacy'],
  relatedPosts: [],
  media,
}
const source = '<p>Kept <em>exactly</em>.</p>\n<details>x</details>\n'
const seeded = seedRichText(source, new Map())

const doc = {
  id: 1,
  slug: 'private-by-default',
  title: 'Private by default',
  publishedAt: '2026-10-02',
  feedGuid: '186',
  coverImage: 3,
  body: seeded.value,
  pressHtmlSources: { body: seeded.source },
}

describe('press savers', () => {
  it('writes index.json and a byte-identical body.html for an unedited body', () => {
    const [index, body] = buildPressArticleChanges(doc, resolved)
    assert.equal(
      index!.path,
      'content/press/articles/private-by-default/index.json'
    )
    const json = JSON.parse((index as { content: string }).content)
    assert.equal(json.feedGuid, '186')
    assert.equal(json.publishedAt, '2026-10-02T00:00:00.000Z')
    assert.deepEqual(json.coverImage, {
      src: '/cms/uploads/cover.webp',
      alt: 'Cover',
      width: 1200,
      height: 630,
    })
    assert.equal(
      body!.path,
      'content/press/articles/private-by-default/body.html'
    )
    assert.equal((body as { content: string }).content, source)
  })

  it('uses per-use alt and caption over the media item', () => {
    const [index] = buildPressArticleChanges(
      {
        ...doc,
        ogImage: 3,
        coverImageCaption: 'Photo: Logos',
        ogImageAlt: 'Social card',
      },
      resolved
    )
    const json = JSON.parse((index as { content: string }).content)
    assert.equal(json.coverImage.alt, 'Cover')
    assert.equal(json.coverImage.caption, 'Photo: Logos')
    assert.equal(json.ogImage.alt, 'Social card')
    assert.equal(json.ogImage.caption, undefined)
    const [decorative] = buildPressArticleChanges(
      { ...doc, coverImageDecorative: true },
      resolved
    )
    assert.equal(
      JSON.parse((decorative as { content: string }).content).coverImage.alt,
      ''
    )
  })

  it('deletes empty HTML siblings and writes episode files under the show', () => {
    assert.deepEqual(htmlFileChange('a/body.html', ''), {
      path: 'a/body.html',
      deleted: true,
    })
    const changes = buildPressEpisodeChanges(
      { ...doc, show: 9, episodeNumber: 14, channels: [] },
      'logos-state',
      resolved
    )
    assert.deepEqual(
      changes.map((change) => [change.path, 'deleted' in change]),
      [
        [
          'content/press/podcasts/logos-state/private-by-default/index.json',
          false,
        ],
        [
          'content/press/podcasts/logos-state/private-by-default/body.html',
          false,
        ],
        [
          'content/press/podcasts/logos-state/private-by-default/transcript.html',
          true,
        ],
      ]
    )
  })

  it('finds the last published state after Save Draft then Publish', async () => {
    const versions = [
      { version: { slug: 'b', _status: 'published' } },
      { version: { slug: 'b', _status: 'draft' } },
      { version: { slug: 'a', _status: 'published' } },
    ]
    let query: Record<string, unknown> | undefined
    const payload = {
      findVersions: async (args: Record<string, unknown>) => {
        query = args
        return {
          docs: versions.filter(
            (entry) => entry.version._status === 'published'
          ),
        }
      },
    } as unknown as Payload
    const previous = await findPreviousPublished<{ slug: string }>(
      payload,
      undefined,
      'press-articles',
      1
    )
    assert.equal(previous?.slug, 'a')
    assert.deepEqual(query?.where, {
      and: [
        { parent: { equals: 1 } },
        { 'version._status': { equals: 'published' } },
      ],
    })
  })
})
