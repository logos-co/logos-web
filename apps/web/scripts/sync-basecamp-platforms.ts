import { join } from 'node:path'

import { getPageCopy } from '@repo/content/loaders'
import type { BasecampRenewalSection } from '@repo/content/schemas'

import { writeFileAtomic } from '../lib/atomic-write'
import { resolveBasecampPlatforms } from '../lib/basecamp-platforms'

const CATALOG_URL =
  'https://github.com/logos-co/logos-modules-release/releases/download/index/index.json'

async function main(): Promise<void> {
  const response = await fetch(CATALOG_URL, { cache: 'no-store' })
  if (!response.ok)
    throw new Error(`Basecamp catalog request failed: ${response.status}`)
  const page = await getPageCopy('/basecamp', 'en')
  const section = page.sections.find(
    (item) => item.componentType === 'basecampRenewal'
  ) as BasecampRenewalSection | undefined
  if (!section) throw new Error('Basecamp renewal section is missing')
  const platforms = resolveBasecampPlatforms(
    await response.json(),
    section.apps
  )
  await writeFileAtomic(
    join(import.meta.dirname, '../lib/data/basecamp-platforms.snapshot.json'),
    `${JSON.stringify(platforms, null, 2)}\n`
  )
  console.info(
    `[sync-basecamp-platforms] refreshed ${Object.keys(platforms).length} app cards`
  )
}

main().catch((error: unknown) => {
  console.error(
    '[sync-basecamp-platforms] failed; refusing to build with stale platform data.',
    error
  )
  process.exitCode = 1
})
