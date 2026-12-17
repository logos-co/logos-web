import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { slugSchema } from '@repo/content/schemas'

import { pressSlugError, slugifyPressTitle } from '../slug'

describe('press slugs', () => {
  const cases: Array<[string, string]> = [
    ['Logos Dev Update: November 2026 -2', 'logos-dev-update-november-2026-2'],
    ['  Hello,   World!  ', 'hello-world'],
    ['Café déjà vu', 'cafe-deja-vu'],
    ['Ship it 🚀 now', 'ship-it-now'],
    ['--Already--dashed--', 'already-dashed'],
    ['A/B & C_D', 'a-b-c-d'],
  ]
  for (const [title, slug] of cases)
    it(`slugifies "${title}"`, () => {
      assert.equal(slugifyPressTitle(title), slug)
      assert.equal(slugSchema.safeParse(slug).success, true)
    })

  it('returns an empty slug for a title with no letters or digits', () => {
    assert.equal(slugifyPressTitle('🚀 !!'), '')
  })

  it('refuses empty and malformed slugs on publish only', () => {
    assert.match(pressSlugError(null, 'published') ?? '', /slug/)
    assert.match(pressSlugError('', undefined) ?? '', /slug/)
    assert.match(pressSlugError('a--b', 'published') ?? '', /hyphens/)
    assert.equal(pressSlugError('a-b', 'published'), null)
    assert.equal(pressSlugError(null, 'draft'), null)
  })

  it('keeps an unchanged mixed-case slug', () => {
    assert.equal(
      pressSlugError('April-progress', 'published', {
        previousSlug: 'April-progress',
      }),
      null
    )
  })

  it('accepts a mixed-case slug from content/press during sync', () => {
    assert.equal(
      pressSlugError('April-progress', 'published', { isContentSync: true }),
      null
    )
  })

  it('keeps new records and edited slugs lowercase', () => {
    assert.match(
      pressSlugError('April-progress', 'published') ?? '',
      /lowercase/
    )
    assert.match(
      pressSlugError('April-Progress', 'published', {
        previousSlug: 'April-progress',
      }) ?? '',
      /lowercase/
    )
    assert.match(
      pressSlugError('April--progress', 'published', {
        isContentSync: true,
      }) ?? '',
      /hyphens/
    )
  })
})
