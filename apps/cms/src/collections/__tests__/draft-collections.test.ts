import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { describe, it } from 'node:test'

import type { CollectionConfig } from 'payload'

const draftCollections = async (): Promise<CollectionConfig[]> => {
  const directory = new URL('../', import.meta.url)
  const modules = await Promise.all(
    readdirSync(directory)
      .filter((file) => file.endsWith('.ts'))
      .map(
        (file) =>
          import(new URL(file, directory).href) as Promise<
            Record<string, unknown>
          >
      )
  )
  return modules
    .flatMap((module) => Object.values(module))
    .filter((value): value is CollectionConfig => {
      const versions = (value as Partial<CollectionConfig> | null)?.versions
      return typeof versions === 'object' && Boolean(versions.drafts)
    })
}

describe('collections with drafts', () => {
  it('hide Unpublish and disable bulk edit', async () => {
    const collections = await draftCollections()

    assert.ok(collections.length > 0)
    for (const { slug, admin, disableBulkEdit } of collections) {
      assert.equal(
        admin?.components?.edit?.UnpublishButton,
        '@/components/admin/content-pr-save-button.tsx#HiddenButton',
        slug
      )
      assert.equal(disableBulkEdit, true, slug)
    }
  })
})
