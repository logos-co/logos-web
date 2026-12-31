import { describe, expect, it } from 'vitest'

import { EXTERNAL_URLS } from '@/constants/routes'
import { resolveBasecampDownloadFile } from '@/lib/basecamp-download-file'

describe('resolveBasecampDownloadFile', () => {
  it('recognises both Linux AppImages', () => {
    for (const href of [
      EXTERNAL_URLS.basecampLinuxX64Download,
      EXTERNAL_URLS.basecampLinuxArm64Download,
    ]) {
      const file = resolveBasecampDownloadFile(href)
      expect(file?.system).toBe('linux')
      expect(file?.fileName).toMatch(/\.AppImage$/)
    }
  })

  it('recognises the Windows installer', () => {
    const file = resolveBasecampDownloadFile(
      EXTERNAL_URLS.basecampWindowsX64Download
    )
    expect(file?.system).toBe('windows')
    expect(file?.fileName).toMatch(/setup\.exe$/)
  })

  it('recognises the macOS file only when it is a disk image', () => {
    const file = resolveBasecampDownloadFile(
      EXTERNAL_URLS.basecampMacArm64Download
    )
    if (EXTERNAL_URLS.basecampMacArm64Download.endsWith('.dmg')) {
      expect(file?.system).toBe('macos')
    } else {
      expect(file).toBeNull()
    }
  })

  it('ignores the release page and other links', () => {
    expect(
      resolveBasecampDownloadFile(EXTERNAL_URLS.basecampRelease)
    ).toBeNull()
    expect(resolveBasecampDownloadFile('https://logos.co/basecamp')).toBeNull()
    expect(resolveBasecampDownloadFile('')).toBeNull()
  })

  it('returns the link it was given so the download can be retried', () => {
    const href = EXTERNAL_URLS.basecampLinuxX64Download
    expect(resolveBasecampDownloadFile(href)?.href).toBe(href)
  })
})
