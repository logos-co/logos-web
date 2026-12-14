import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { BuilderHubSettings, BuilderListingSettings } from '../BuilderHub'
import { BuilderResources } from '../BuilderResources'
import {
  CircleEvents,
  CircleInitiatives,
  CircleResources,
  Circles,
} from '../Circles'
import { Ideas } from '../Ideas'
import {
  createChangePullRequestHook,
  createDeletePullRequestHook,
  createUnpublishPullRequestHooks,
  isPublishedContent,
  lockResourceBeforeChange,
} from '../content-pr-hooks'
import { Pages } from '../Pages'
import { PressArticles, PressEpisodes } from '../PressPosts'
import { PressAuthors, PressShows, PressTags } from '../PressRelations'
import { pruneEditedHtmlSources } from '../press-hooks'
import { Rfps } from '../Rfps'
import {
  SiteFooterContent,
  SiteNavigationContent,
  SiteSettingsContent,
} from '../SiteContent'

const repoBackedCollections = [
  Pages,
  BuilderHubSettings,
  BuilderListingSettings,
  BuilderResources,
  SiteSettingsContent,
  SiteNavigationContent,
  SiteFooterContent,
  Circles,
  CircleEvents,
  CircleInitiatives,
  CircleResources,
  Ideas,
  Rfps,
  PressArticles,
  PressEpisodes,
  PressShows,
  PressAuthors,
  PressTags,
]

describe('repo-backed content PR hooks', () => {
  it('creates content PRs only after Payload saves successfully', () => {
    for (const collection of repoBackedCollections) {
      assert.ok(
        collection.hooks?.afterChange?.length,
        `${collection.slug} should create content PRs in afterChange`
      )
      assert.deepEqual(
        (collection.hooks?.beforeChange ?? []).filter(
          (hook) =>
            hook !== lockResourceBeforeChange &&
            hook !== pruneEditedHtmlSources &&
            !hook.name.startsWith('beforeChange')
        ),
        [],
        `${collection.slug} should not create content PRs before persistence`
      )
    }
  })
})

describe('draft-aware content PR hooks', () => {
  const saved: unknown[] = []
  const save = async ({ doc }: { doc: unknown }) => {
    saved.push(doc)
    return {
      branchName: 'content/x',
      pullRequestNumber: 1,
      pullRequestUrl: 'https://github.com/o/r/pull/1',
      commitSha: 'sha',
      contentChangeRequestId: 1,
    }
  }
  const req = { user: { id: 1, email: 'editor@example.com' }, payload: {} }
  const runChange = (doc: Record<string, unknown>) =>
    createChangePullRequestHook({ save })({
      context: {},
      doc,
      previousDoc: doc,
      req,
      operation: 'update',
    } as never)

  it('treats documents without a status as published', () => {
    assert.equal(isPublishedContent({ slug: 'a' }), true)
    assert.equal(isPublishedContent({ _status: 'published' }), true)
    assert.equal(isPublishedContent({ _status: 'draft' }), false)
  })

  it('opens no PR for a draft save', async () => {
    saved.length = 0
    await runChange({ slug: 'a', _status: 'draft' })
    assert.deepEqual(saved, [])
  })

  it('opens a PR when a document is published', async () => {
    saved.length = 0
    await runChange({ slug: 'a', _status: 'published' })
    assert.equal(saved.length, 1)
  })

  it('keeps opening PRs for collections without drafts', async () => {
    saved.length = 0
    await runChange({ slug: 'a' })
    assert.equal(saved.length, 1)
  })

  it('opens no deletion PR for a record that was never published', async () => {
    saved.length = 0
    const hook = createDeletePullRequestHook({ collection: 'pages', save })
    const deleteRequest = (status: string) => ({
      ...req,
      payload: { findByID: async () => ({ slug: 'a', _status: status }) },
    })
    await hook({ context: {}, id: 1, req: deleteRequest('draft') } as never)
    assert.deepEqual(saved, [])
    await hook({ context: {}, id: 1, req: deleteRequest('published') } as never)
    assert.equal(saved.length, 1)
  })

  it('opens a removal PR for the published row when a record is unpublished', async () => {
    const hooks = createUnpublishPullRequestHooks({
      collection: 'press-articles',
      save,
    })
    const run = async (before: string, after: string) => {
      const rows = [
        { id: 1, slug: 'old', _status: before },
        { id: 1, slug: 'old', _status: after },
      ]
      const context: Record<string, unknown> = {}
      const hookReq = {
        ...req,
        payload: { db: { findOne: async () => rows.shift() } },
      }
      await hooks.beforeChange({
        context,
        data: { _status: 'draft' },
        operation: 'update',
        originalDoc: { id: 1, slug: 'new-draft', _status: 'draft' },
        req: hookReq,
      } as never)
      await hooks.afterChange({
        context,
        doc: { id: 1, slug: 'new-draft', _status: 'draft' },
        req: hookReq,
      } as never)
    }
    saved.length = 0
    await run('published', 'published')
    assert.deepEqual(saved, [], 'a draft save keeps the published row')
    await run('draft', 'draft')
    assert.deepEqual(saved, [])
    await run('published', 'draft')
    assert.deepEqual(saved, [{ id: 1, slug: 'old', _status: 'published' }])
  })

  it('wires the removal PR into every press collection with drafts', () => {
    for (const collection of [PressArticles, PressEpisodes, PressShows]) {
      assert.equal(collection.hooks?.afterChange?.length, 2, collection.slug)
      assert.equal(collection.hooks?.beforeChange?.length, 2, collection.slug)
    }
  })
})

describe('press slug fields', () => {
  const slugSource = (fields: unknown): unknown => {
    for (const field of fields as Array<Record<string, unknown>>) {
      if (field.name === 'slug') {
        const component = (
          field.admin as { components: { Field: { clientProps: unknown } } }
        ).components.Field
        return (component.clientProps as { sourceField: string }).sourceField
      }
      if (field.fields) {
        const found = slugSource(field.fields)
        if (found) return found
      }
    }
    return undefined
  }

  it('regenerates each slug from a field the collection has', () => {
    for (const collection of [
      PressArticles,
      PressEpisodes,
      PressShows,
      PressAuthors,
      PressTags,
    ]) {
      const source = slugSource(collection.fields)
      assert.ok(
        JSON.stringify(collection.fields).includes(`"name":"${source}"`),
        `${collection.slug} slug source ${String(source)} is not a field`
      )
    }
    assert.equal(slugSource(PressAuthors.fields), 'name')
    assert.equal(slugSource(PressTags.fields), 'name')
  })
})
