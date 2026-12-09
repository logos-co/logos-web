import { EXTERNAL_URLS } from '@/constants/routes'

export type BasecampPlatform = 'linux' | 'macos' | 'windows' | 'unknown'
export type BasecampArchitecture = 'arm64' | 'x86_64' | 'unknown'
export type BasecampInstallationPurpose = 'blockchain'

export interface BasecampClientPlatform {
  readonly architecture?: string
  readonly bitness?: string
  readonly platform?: string
  readonly preferredPlatform?: string | null
  readonly userAgent?: string
  readonly purpose?: BasecampInstallationPurpose
}

export function detectBasecampPlatform({
  platform = '',
  userAgent = '',
}: BasecampClientPlatform): BasecampPlatform {
  const value = `${platform} ${userAgent}`.toLowerCase()

  if (/android|iphone|ipad|ipod/.test(value)) return 'unknown'
  if (/windows|win32|win64/.test(value)) return 'windows'
  if (/macintosh|mac os|macos|macintel/.test(value)) return 'macos'
  if (/linux|x11/.test(value)) return 'linux'

  return 'unknown'
}

function detectArchitecture({
  architecture = '',
  bitness = '',
  platform = '',
  userAgent = '',
}: BasecampClientPlatform): BasecampArchitecture {
  const highEntropyArchitecture = architecture.toLowerCase()

  if (bitness === '32') return 'unknown'

  if (
    /aarch64|arm64|armv8/.test(highEntropyArchitecture) ||
    (highEntropyArchitecture === 'arm' && bitness === '64')
  ) {
    return 'arm64'
  }

  if (
    /x86_64|x64|amd64/.test(highEntropyArchitecture) ||
    (/^x86$/.test(highEntropyArchitecture) && bitness === '64')
  ) {
    return 'x86_64'
  }

  const fallback = `${platform} ${userAgent}`.toLowerCase()

  if (/aarch64|arm64|armv8/.test(fallback)) return 'arm64'
  if (/x86_64|x64|amd64|win64|wow64|macintel/.test(fallback)) {
    return 'x86_64'
  }

  return 'unknown'
}

export function resolveBasecampDownloadTarget(
  client: BasecampClientPlatform
): string {
  const detectedPlatform = detectBasecampPlatform(client)
  const preferredPlatform =
    client.preferredPlatform === 'linux' ||
    client.preferredPlatform === 'macos' ||
    client.preferredPlatform === 'windows'
      ? client.preferredPlatform
      : null

  if (preferredPlatform === 'windows' && client.purpose !== 'blockchain') {
    return EXTERNAL_URLS.basecampWindowsX64Download
  }

  if (preferredPlatform && preferredPlatform !== detectedPlatform) {
    return EXTERNAL_URLS.basecampRelease
  }

  const platform = preferredPlatform ?? detectedPlatform
  const architecture = detectArchitecture(client)

  // Blockchain modules require the Linux AppImage under WSL2, not the native installer.
  if (
    platform === 'windows' &&
    architecture === 'x86_64' &&
    client.purpose === 'blockchain'
  ) {
    return EXTERNAL_URLS.basecampWindowsBlockchainGuide
  }

  if (platform === 'linux' && architecture === 'arm64') {
    return EXTERNAL_URLS.basecampLinuxArm64Download
  }

  if (platform === 'linux' && architecture === 'x86_64') {
    return EXTERNAL_URLS.basecampLinuxX64Download
  }

  if (platform === 'macos' && architecture === 'arm64') {
    return EXTERNAL_URLS.basecampMacArm64Install
  }

  if (platform === 'windows' && architecture === 'x86_64') {
    return EXTERNAL_URLS.basecampWindowsX64Download
  }

  return EXTERNAL_URLS.basecampRelease
}
