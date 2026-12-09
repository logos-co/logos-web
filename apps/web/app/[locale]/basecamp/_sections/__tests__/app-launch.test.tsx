import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getPageCopy } from '@repo/content/loaders'
import type { BasecampRenewalSection } from '@repo/content/schemas'

import {
  buildAppQueryUrl,
  extractBasecampAppPackage,
  findBasecampAppByPackage,
  formatLaunchCopy,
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
    expect(
      formatLaunchCopy(launchDialog.launchFeedback, {
        uri: 'basecamp://app/chat_ui',
      })
    ).toContain('basecamp://app/chat_ui')
  })

  it('adds and clears the ?app query parameter while preserving other params and hash', () => {
    expect(
      buildAppQueryUrl('https://logos.co/basecamp?utm_source=x#run-apps', 'chat_ui')
    ).toBe('/basecamp?utm_source=x&app=chat_ui#run-apps')

    expect(
      buildAppQueryUrl('https://logos.co/basecamp?utm_source=x&app=chat_ui#run-apps', null)
    ).toBe('/basecamp?utm_source=x#run-apps')

    expect(buildAppQueryUrl('https://logos.co/basecamp?app=chat_ui', null)).toBe(
      '/basecamp'
    )
  })
})

describe('AppLaunchDialog', () => {
  const chatCard = findBasecampAppByPackage(cards, 'chat_ui')!
  const storageCard = findBasecampAppByPackage(cards, 'storage_ui')!

  it('renders both the basecamp:// launch link and install fallback', () => {
    const html = renderToStaticMarkup(
      <AppLaunchDialog
        card={chatCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="macos"
      />
    )

    expect(html).toContain('Open Chat in Basecamp')
    expect(html).toContain('href="basecamp://app/chat_ui"')
    expect(html).toContain('have Basecamp?')
    expect(html).toContain(launchDialog.installAction.label)
    expect(html).toContain('href="#get-started"')
    expect(html).toContain(launchDialog.linuxNote)
    expect(html).toContain(launchDialog.unavailableSuffix)
    expect(html).not.toContain('not yet available on native Windows')
  })

  it('shows the Windows unavailability note on Windows for apps without a Windows build', () => {
    const html = renderToStaticMarkup(
      <AppLaunchDialog
        card={chatCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="windows"
      />
    )

    expect(html).toContain('Chat is not yet available on native Windows')
  })

  it('omits the Windows unavailability note on Windows for Windows-supported apps', () => {
    const html = renderToStaticMarkup(
      <AppLaunchDialog
        card={storageCard}
        copy={launchDialog}
        onClose={() => undefined}
        detectedPlatformOverride="windows"
      />
    )

    expect(html).not.toContain('not yet available on native Windows')
    expect(html).not.toContain(launchDialog.unavailableSuffix)
  })
})
