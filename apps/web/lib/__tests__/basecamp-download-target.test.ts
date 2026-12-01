import { describe, expect, it, vi } from 'vitest'

import { EXTERNAL_URLS } from '@/constants/routes'
import { resolveBasecampDownloadTarget } from '@/lib/basecamp-download-target'
import basecampRelease from '../data/basecamp-release.snapshot.json' with { type: 'json' }

const releases = 'https://github.com/logos-co/logos-basecamp/releases'

describe('resolveBasecampDownloadTarget', () => {
  it('selects the x86_64 AppImage for x86_64 Linux', () => {
    expect(
      resolveBasecampDownloadTarget({
        platform: 'Linux x86_64',
        preferredPlatform: 'linux',
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
      })
    ).toBe(EXTERNAL_URLS.basecampLinuxX64Download)
  })

  it('selects the ARM64 AppImage for ARM64 Linux', () => {
    expect(
      resolveBasecampDownloadTarget({
        architecture: 'arm',
        bitness: '64',
        platform: 'Linux',
        preferredPlatform: 'linux',
      })
    ).toBe(EXTERNAL_URLS.basecampLinuxArm64Download)
  })

  it('selects the Apple silicon install link when high-entropy data matches', () => {
    expect(
      resolveBasecampDownloadTarget({
        architecture: 'arm',
        bitness: '64',
        platform: 'macOS',
        preferredPlatform: 'macos',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      })
    ).toBe(EXTERNAL_URLS.basecampMacArm64Install)
  })

  it.each([
    {
      tag: '0.4.0+build.1',
      asset: 'logos-basecamp-aarch64-unsigned.app.tar.gz',
      expected: 'tag/0.4.0%2Bbuild.1#download:~:text=Download',
    },
    {
      tag: '0.5.0',
      asset: 'logos-basecamp-aarch64.dmg',
      expected: 'download/0.5.0/logos-basecamp-aarch64.dmg',
    },
  ])(
    'routes Apple silicon correctly for $asset',
    async ({ tag, asset, expected }) => {
      vi.resetModules()
      vi.doMock('../data/basecamp-release.snapshot.json', () => ({
        default: {
          tag,
          downloads: {
            ...basecampRelease.downloads,
            macArm64: `${releases}/download/${encodeURIComponent(tag)}/${asset}`,
          },
        },
      }))

      try {
        const { resolveBasecampDownloadTarget } =
          await import('@/lib/basecamp-download-target')
        expect(
          resolveBasecampDownloadTarget({
            platform: 'macOS',
            architecture: 'arm64',
          })
        ).toBe(`${releases}/${expected}`)
      } finally {
        vi.doUnmock('../data/basecamp-release.snapshot.json')
        vi.resetModules()
      }
    }
  )

  it('uses the release page for Intel macOS because no Intel build exists', () => {
    expect(
      resolveBasecampDownloadTarget({
        platform: 'MacIntel',
        preferredPlatform: 'macos',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      })
    ).toBe(EXTERNAL_URLS.basecampRelease)
  })

  it('selects the Windows x86_64 installer', () => {
    expect(
      resolveBasecampDownloadTarget({
        architecture: 'x86',
        bitness: '64',
        platform: 'Windows',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      })
    ).toBe(EXTERNAL_URLS.basecampWindowsX64Download)
  })

  it('selects the Windows installer for the explicit Windows link', () => {
    expect(
      resolveBasecampDownloadTarget({
        architecture: 'arm',
        bitness: '64',
        platform: 'macOS',
        preferredPlatform: 'windows',
      })
    ).toBe(EXTERNAL_URLS.basecampWindowsX64Download)
  })

  it.each([
    { architecture: 'x86', bitness: '64' },
    { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  ])('directs Windows blockchain users to WSL2 guidance: %j', (hardware) => {
    expect(
      resolveBasecampDownloadTarget({
        ...hardware,
        platform: 'Windows',
        purpose: 'blockchain',
      })
    ).toBe(EXTERNAL_URLS.basecampWindowsBlockchainGuide)
  })

  it.each([
    { architecture: 'arm', bitness: '64' },
    { architecture: 'x86', bitness: '32' },
    {},
  ])(
    'keeps the release fallback for unsupported Windows blockchain clients: %j',
    (hardware) => {
      expect(
        resolveBasecampDownloadTarget({
          ...hardware,
          platform: 'Windows',
          purpose: 'blockchain',
        })
      ).toBe(EXTERNAL_URLS.basecampRelease)
    }
  )

  it('keeps the direct Linux download for blockchain users', () => {
    expect(
      resolveBasecampDownloadTarget({
        platform: 'Linux x86_64',
        purpose: 'blockchain',
      })
    ).toBe(EXTERNAL_URLS.basecampLinuxX64Download)
  })

  it('uses the Apple silicon install link for blockchain users', () => {
    expect(
      resolveBasecampDownloadTarget({
        platform: 'macOS',
        architecture: 'arm',
        bitness: '64',
        purpose: 'blockchain',
      })
    ).toBe(EXTERNAL_URLS.basecampMacArm64Install)
  })

  it('uses the release page when the selected OS differs from the current OS', () => {
    expect(
      resolveBasecampDownloadTarget({
        architecture: 'x86',
        bitness: '64',
        platform: 'Windows',
        preferredPlatform: 'linux',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      })
    ).toBe(EXTERNAL_URLS.basecampRelease)
  })

  it('uses the release page when the platform or architecture is unknown', () => {
    expect(resolveBasecampDownloadTarget({})).toBe(
      EXTERNAL_URLS.basecampRelease
    )
  })
  it.each([
    { platform: 'Linux', architecture: 'arm', bitness: '32' },
    {
      platform: 'Windows',
      architecture: 'x86',
      bitness: '32',
      userAgent: 'Win64; x64',
    },
    { platform: 'Linux', architecture: 'arm' },
    { platform: 'Windows', architecture: 'arm', bitness: '64' },
    {
      platform: 'Linux',
      architecture: 'arm',
      bitness: '64',
      userAgent: 'Android',
    },
    { platform: 'MacIntel', userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0)' },
  ])(
    'uses the release page for unsupported or ambiguous clients: %j',
    (client) => {
      expect(resolveBasecampDownloadTarget(client)).toBe(
        EXTERNAL_URLS.basecampRelease
      )
    }
  )
})
