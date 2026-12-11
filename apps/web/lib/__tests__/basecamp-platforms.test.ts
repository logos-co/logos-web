import { describe, expect, it } from 'vitest'

import { getPageCopy } from '@repo/content/loaders'
import type { BasecampRenewalSection } from '@repo/content/schemas'

import {
  applyBasecampPlatforms,
  resolveBasecampPlatforms,
} from '../basecamp-platforms'

const page = await getPageCopy('/basecamp', 'en')
const section = page.sections.find(
  (item) => item.componentType === 'basecampRenewal'
) as BasecampRenewalSection
const copy = {
  ...section.apps,
  cards: [section.apps.cards.find((card) => card.title === 'Chat')!],
}
const all = {
  'darwin-arm64': 'app',
  'linux-amd64': 'app',
  'linux-arm64': 'app',
  'windows-x86_64': 'app',
}
const pkg = (
  name: string,
  main: Record<string, string>,
  dependencies: (string | { name: string })[] = []
) => ({
  name,
  versions: [{ manifest: { main, dependencies } }],
})

describe('Basecamp catalog platform resolution', () => {
  it('checks transitive dependencies and applies new availability to cards without changing the content', () => {
    const catalog = {
      packages: [
        pkg('chat_ui', all, [{ name: 'first' }]),
        pkg('first', all, ['second']),
        pkg('second', { ...all, 'windows-x86_64': '' }, ['first']),
      ],
    }
    delete catalog.packages[2]!.versions[0]!.manifest.main['windows-x86_64']
    const platforms = resolveBasecampPlatforms(catalog, copy)
    expect(platforms.chat_ui).toEqual(['macos', 'linux'])
    const updated = applyBasecampPlatforms(copy, { chat_ui: ['windows'] })
    expect(updated.cards[0]!.platforms).toEqual(['windows'])
    expect(copy.cards[0]!.platforms).toEqual(['macos', 'linux'])
  })

  it('requires both Linux builds and treats missing dependencies as unavailable', () => {
    const catalog = {
      packages: [
        pkg('chat_ui', all, ['module']),
        pkg('module', { 'darwin-arm64': 'app', 'linux-amd64': 'app' }, [
          'missing',
        ]),
      ],
    }
    expect(() => resolveBasecampPlatforms(catalog, copy)).toThrow(
      'No supported platforms'
    )
    catalog.packages.push(pkg('missing', all))
    expect(resolveBasecampPlatforms(catalog, copy).chat_ui).toEqual(['macos'])
  })

  it('rejects missing apps and malformed catalog or snapshots', () => {
    expect(() =>
      resolveBasecampPlatforms({ packages: [pkg('other', all)] }, copy)
    ).toThrow('Missing Basecamp app')
    expect(() => resolveBasecampPlatforms({ packages: [] }, copy)).toThrow()
    expect(() => applyBasecampPlatforms(copy, {})).toThrow('Missing or invalid')
  })
})
