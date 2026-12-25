import { EXTERNAL_URLS } from '@/constants/routes'

export type BasecampDownloadSystem = 'linux' | 'macos' | 'windows'

export interface BasecampDownloadFile {
  readonly system: BasecampDownloadSystem
  readonly href: string
  readonly fileName: string
}

const DOWNLOAD_SYSTEMS: ReadonlyMap<string, BasecampDownloadSystem> = new Map([
  [EXTERNAL_URLS.basecampLinuxArm64Download, 'linux'],
  [EXTERNAL_URLS.basecampLinuxX64Download, 'linux'],
  [EXTERNAL_URLS.basecampWindowsX64Download, 'windows'],
  // The unsigned archive needs Terminal steps; its links go to the release page.
  ...(EXTERNAL_URLS.basecampMacArm64Download.endsWith('.dmg')
    ? [[EXTERNAL_URLS.basecampMacArm64Download, 'macos'] as const]
    : []),
])

export function resolveBasecampDownloadFile(
  href: string
): BasecampDownloadFile | null {
  const system = DOWNLOAD_SYSTEMS.get(href)
  if (!system) return null

  const fileName = decodeURIComponent(href.slice(href.lastIndexOf('/') + 1))
  return { system, href, fileName }
}
