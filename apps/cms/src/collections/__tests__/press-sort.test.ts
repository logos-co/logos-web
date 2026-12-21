import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { Field } from 'payload'
import { PressArticles, PressEpisodes } from '../PressPosts'
import { PressShows } from '../PressRelations'

const findField = (fields: Field[], name: string) =>
  fields.find((field) => 'name' in field && field.name === name)

it('sorts press articles and episodes newest first', () => {
  assert.equal(PressArticles.defaultSort, '-publishedAt')
  assert.equal(PressEpisodes.defaultSort, '-publishedAt')
  assert.ok(PressEpisodes.admin?.defaultColumns?.includes('publishedAt'))
})

it('sorts show episodes newest first', () => {
  const episodes = findField(PressShows.fields, 'episodes')
  assert.equal(episodes?.type, 'join')
  assert.equal(episodes.defaultSort, '-publishedAt')
})
