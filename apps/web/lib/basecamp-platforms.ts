import { z } from 'zod'

import type { BasecampRenewalSection } from '@repo/content/schemas'

import { extractBasecampAppPackage } from '../app/[locale]/basecamp/_sections/app-launch'

type AppsCopy = BasecampRenewalSection['apps']
type Platform = AppsCopy['cards'][number]['platforms'][number]

const manifestSchema = z.object({
  main: z.record(z.string(), z.unknown()).nullish(),
  dependencies: z
    .array(z.union([z.string(), z.object({ name: z.string() })]))
    .nullish(),
})
const catalogSchema = z.object({
  packages: z
    .array(
      z.object({
        name: z.string(),
        versions: z.array(z.object({ manifest: manifestSchema })).min(1),
      })
    )
    .min(1),
})

const systems: ReadonlyArray<{
  platform: Platform
  builds: readonly string[]
}> = [
  { platform: 'macos', builds: ['darwin-arm64'] },
  { platform: 'linux', builds: ['linux-amd64', 'linux-arm64'] },
  { platform: 'windows', builds: ['windows-x86_64'] },
]

export function resolveBasecampPlatforms(
  catalog: unknown,
  copy: AppsCopy
): Record<string, Platform[]> {
  const parsed = catalogSchema.parse(catalog)
  const packages = new Map(
    parsed.packages.map((pkg) => [pkg.name, pkg.versions[0]!.manifest])
  )

  function available(name: string, build: string, seen: Set<string>): boolean {
    if (seen.has(name)) return true
    seen.add(name)
    const manifest = packages.get(name)
    if (!manifest || !Object.hasOwn(manifest.main ?? {}, build)) return false
    return (manifest.dependencies ?? []).every((dependency) =>
      available(
        typeof dependency === 'string' ? dependency : dependency.name,
        build,
        seen
      )
    )
  }

  return Object.fromEntries(
    copy.cards.map((card) => {
      const name = extractBasecampAppPackage(card.action.href)
      if (!name || !packages.has(name))
        throw new Error(`Missing Basecamp app in catalog: ${card.action.href}`)
      const platforms = systems
        .filter(({ builds }) =>
          builds.every((build) => available(name, build, new Set()))
        )
        .map(({ platform }) => platform)
      if (platforms.length === 0)
        throw new Error(`No supported platforms for Basecamp app: ${name}`)
      return [name, platforms]
    })
  )
}

export function applyBasecampPlatforms(
  copy: AppsCopy,
  snapshot: Record<string, readonly string[]>
): AppsCopy {
  return {
    ...copy,
    cards: copy.cards.map((card) => {
      const name = extractBasecampAppPackage(card.action.href)
      const platforms = name ? snapshot[name] : undefined
      if (
        !platforms?.length ||
        platforms.some(
          (platform) => !['macos', 'linux', 'windows'].includes(platform)
        )
      ) {
        throw new Error(
          `Missing or invalid Basecamp platform data: ${card.action.href}`
        )
      }
      return { ...card, platforms: platforms as Platform[] }
    }),
  }
}
