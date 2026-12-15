import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { ContentNotFoundError, setContentRoot } from '../_fs'
import {
  getPressArticle,
  getPressArticles,
  getPressEpisode,
  getPressEpisodes,
  getPressLibrary,
  getPressShows,
  validatePressLibrary,
} from '../press'

const fixtureRoot = resolve(import.meta.dirname, 'fixtures', 'press-content')

describe('press loaders', () => {
  let root: string

  before(async () => {
    root = await mkdtemp(join(tmpdir(), 'press-content-'))
    await cp(fixtureRoot, root, { recursive: true })
    setContentRoot(root)
  })

  after(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('loads an article with its HTML body', async () => {
    const article = await getPressArticle('private-by-default')
    assert.equal(article.legacyId, 186)
    assert.deepEqual(article.authors, ['logos', 'jarrad-hope'])
    assert.equal(article.coverImage?.src, '/cms/uploads/private-by-default.jpg')
    assert.equal(article.featured, true)
    assert.deepEqual(article.blocks, [])
    const body = await readFile(
      join(root, 'press/articles/private-by-default/body.html'),
      'utf8'
    )
    assert.equal(article.bodyHtml, body)
  })

  it('loads an episode with body, transcript and channels', async () => {
    const episode = await getPressEpisode('logos-state', 'sovereign-cities')
    assert.equal(episode.show, 'logos-state')
    assert.equal(episode.episodeNumber, 14)
    assert.equal(episode.channels[1]?.name, 'Apple_Podcasts')
    assert.match(episode.transcriptHtml ?? '', /Welcome/)
    assert.match(episode.bodyHtml ?? '', /Show notes/)
  })

  it('validates cross references across the library', async () => {
    const library = await getPressLibrary()
    assert.equal(library.articles.length, 1)
    assert.equal(library.episodes.length, 1)
    assert.deepEqual(
      (await getPressShows()).map((show) => show.slug),
      ['logos-state']
    )
    assert.equal(library.authors.length, 2)
  })

  it('throws ContentNotFoundError for an unknown article', async () => {
    await assert.rejects(
      getPressArticle('missing'),
      (err) => err instanceof ContentNotFoundError
    )
  })

  it('rejects an unknown author reference', async () => {
    const path = join(root, 'press/articles/private-by-default/index.json')
    const original = await readFile(path, 'utf8')
    await writeFile(
      path,
      JSON.stringify({ ...JSON.parse(original), authors: ['nobody'] })
    )
    try {
      await assert.rejects(getPressLibrary(), /unknown author "nobody"/)
    } finally {
      await writeFile(path, original)
    }
  })

  it('keeps a legacy mixed-case article slug', async () => {
    const dir = join(root, 'press/articles/April-progress')
    await cp(join(root, 'press/articles/private-by-default'), dir, {
      recursive: true,
    })
    const path = join(dir, 'index.json')
    const index = JSON.parse(await readFile(path, 'utf8'))
    await writeFile(
      path,
      JSON.stringify({ ...index, slug: 'April-progress', legacyId: 999 })
    )
    try {
      const article = await getPressArticle('April-progress')
      assert.equal(article.slug, 'April-progress')
      await getPressLibrary()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('rejects post slugs that differ only by case', async () => {
    const library = await getPressLibrary()
    const [article] = library.articles
    assert.ok(article)
    assert.throws(
      () =>
        validatePressLibrary({
          ...library,
          articles: [
            ...library.articles,
            { ...article, slug: article.slug.toUpperCase() },
          ],
        }),
      /differ only by letter case/
    )
  })

  it('rejects an episode stored under another show', async () => {
    const path = join(
      root,
      'press/podcasts/logos-state/sovereign-cities/index.json'
    )
    const original = await readFile(path, 'utf8')
    await writeFile(
      path,
      JSON.stringify({ ...JSON.parse(original), show: 'other' })
    )
    try {
      await assert.rejects(getPressEpisodes(), /does not match its path/)
    } finally {
      await writeFile(path, original)
    }
  })

  it('rejects images outside CMS uploads', async () => {
    const path = join(root, 'press/articles/private-by-default/index.json')
    const original = await readFile(path, 'utf8')
    const parsed = JSON.parse(original)
    await writeFile(
      path,
      JSON.stringify({
        ...parsed,
        coverImage: { ...parsed.coverImage, src: 'https://example.com/a.jpg' },
      })
    )
    try {
      await assert.rejects(getPressArticles(), /\/cms\/uploads\//)
    } finally {
      await writeFile(path, original)
    }
  })

  it('returns an empty library when content/press is absent', async () => {
    const empty = await mkdtemp(join(tmpdir(), 'press-empty-'))
    setContentRoot(empty)
    try {
      assert.deepEqual(await getPressLibrary(), {
        authors: [],
        tags: [],
        shows: [],
        articles: [],
        episodes: [],
      })
    } finally {
      setContentRoot(root)
      await rm(empty, { recursive: true, force: true })
    }
  })
})
