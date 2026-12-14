import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getPageCopy } from '@repo/content/loaders'
import type { BasecampRenewalSection } from '@repo/content/schemas'

import {
  buildAppQueryUrl,
  extractBasecampAppPackage,
  findBasecampAppByPackage,
  formatLaunchCopy,
  formatPlatformList,
  isMobileDevice,
} from '../app-launch'
import { AppLaunchDialog } from '../app-launch-dialog'

const basecampPage = await getPageCopy('/basecamp', 'en')
const renewal = basecampPage.sections[0] as BasecampRenewalSection
const { cards, launchDialog } = renewal.apps

describe('Basecamp app launch helpers', () => {
  it('extracts package names from basecamp://app/ URIs', () => {
    expect(extractBasecampAppPackage('basecamp://app/chat_ui')).toBe('chat_ui')
    expect(extractBasecampAppPackage('basecamp://app/')).toBeNull()
    expect(extractBasecampAppPackage('https://logos.co/basecamp')).toBeNull()
  })

  it('finds an app card by package name case-insensitively', () => {
    expect(findBasecampAppByPackage(cards, 'chat_ui')?.title).toBe('Chat')
    expect(findBasecampAppByPackage(cards, 'CHAT_UI')?.title).toBe('Chat')
    expect(findBasecampAppByPackage(cards, 'nonexistent')).toBeNull()
    expect(findBasecampAppByPackage(cards, null)).toBeNull()
  })

  it('substitutes copy placeholders', () => {
    expect(formatLaunchCopy(launchDialog.title, { app: 'Chat' })).toBe(
      'Open Chat in Basecamp'
    )
  })

  it('formats platform lists naturally without middots', () => {
    expect(formatPlatformList(['macOS', 'Linux'])).toBe('macOS and Linux')
    expect(formatPlatformList(['macOS', 'Linux', 'Windows'])).toBe(
      'macOS, Linux and Windows'
    )
    expect(formatPlatformList(['macOS', 'Linux'], 'or')).toBe('macOS or Linux')
  })

  it('recognises mobile devices, including iPads reporting a desktop user agent', () => {
    expect(isMobileDevice('iPhone', 'iPhone', 5)).toBe(true)
    expect(isMobileDevice('Linux armv8l', 'Android', 5)).toBe(true)
    expect(isMobileDevice('MacIntel', 'Macintosh', 5)).toBe(true)
    expect(isMobileDevice('MacIntel', 'Macintosh', 0)).toBe(false)
    expect(isMobileDevice('Linux x86_64', 'Linux', 0)).toBe(false)
  })

  it('adds and clears the ?app query parameter while preserving other params and hash', () => {
    expect(
      buildAppQueryUrl(
        'https://logos.co/basecamp?utm_source=x#run-apps',
        'chat_ui'
      )
    ).toBe('/basecamp?utm_source=x&app=chat_ui#run-apps')

    expect(
      buildAppQueryUrl(
        'https://logos.co/basecamp?utm_source=x&app=chat_ui#run-apps',
        null
      )
    ).toBe('/basecamp?utm_source=x#run-apps')

    expect(
      buildAppQueryUrl('https://logos.co/basecamp?app=chat_ui', null)
    ).toBe('/basecamp')
  })
})

describe('AppLaunchDialog', () => {
  const chatCard = findBasecampAppByPackage(cards, 'chat_ui')!
  const storageCard = findBasecampAppByPackage(cards, 'storage_ui')!

  it('offers a link to copy on mobile without desktop launch or install actions', () => {
    const html = renderToStaticMarkup(
      <AppLaunchDialog
        card={chatCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="mobile"
      />
    )
    expect(html).toContain(
      'Basecamp is available on desktop. Copy this link and open it on macOS or Linux.'
    )
    expect(html).toContain('Copy link')
    expect(html).not.toContain('basecamp://app/chat_ui')
    expect(html).not.toContain('href="#get-started"')
  })

  it('renders the launch link, natural platform sentence, and install link on macOS', () => {
    const html = renderToStaticMarkup(
      <AppLaunchDialog
        card={chatCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="macos"
      />
    )

    expect(html).toContain('Open Chat in Basecamp')
    expect(html).toContain('Runs on macOS and Linux.')
    expect(html).toContain('href="basecamp://app/chat_ui"')
    expect(html).toContain('href="#get-started"')
    expect(html).toContain(launchDialog.installLink)
    expect(html).not.toContain(launchDialog.linuxNote)
    expect(html).not.toContain('No Windows build')
  })

  it('shows the Linux AppImage note only on Linux', () => {
    const html = renderToStaticMarkup(
      <AppLaunchDialog
        card={chatCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="linux"
      />
    )

    expect(html).toContain('Runs on macOS and Linux.')
    expect(html).toContain(launchDialog.linuxNote)
  })

  it('names the app in the Windows unavailability line only when the app has no Windows build', () => {
    const chatHtml = renderToStaticMarkup(
      <AppLaunchDialog
        card={chatCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="windows"
      />
    )
    const storageHtml = renderToStaticMarkup(
      <AppLaunchDialog
        card={storageCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="windows"
      />
    )

    expect(chatHtml).toContain(
      'Chat isn&#x27;t on Windows yet. It runs on macOS and Linux.'
    )
    expect(chatHtml).not.toContain('basecamp://app/chat_ui')
    expect(chatHtml).toContain('href="#get-started"')
    expect(chatHtml).toContain(launchDialog.installLink)
    expect(chatHtml).not.toContain(launchDialog.installPrompt)
    expect(storageHtml).toContain('Runs on macOS, Linux and Windows.')
    expect(storageHtml).not.toContain('No Windows build')
  })
})
