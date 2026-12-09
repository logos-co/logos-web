'use client'

import { type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import Image from 'next/image'
import { BasecampCheckIcon, XIcon } from '@acid-info/logos-ui'

import {
  detectBasecampPlatform,
  type BasecampPlatform,
} from '@/lib/basecamp-download-target'

import type { Renewal } from './atoms'
import {
  BASECAMP_APP_PLATFORMS,
  formatLaunchCopy,
} from './app-launch'
import { InstallLink } from './install-link'

type AppCard = Renewal['apps']['cards'][number]
type LaunchDialogCopy = Renewal['apps']['launchDialog']

interface AppLaunchDialogProps {
  card: AppCard | null
  copy: LaunchDialogCopy
  onClose: (options?: { restoreFocus?: boolean }) => void
  detectedPlatformOverride?: BasecampPlatform
}

interface NavigatorWithUserAgentData extends Navigator {
  userAgentData?: {
    platform?: string
  }
}

export function AppLaunchDialog({
  card,
  copy,
  onClose,
  detectedPlatformOverride,
}: AppLaunchDialogProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const [detectedPlatform, setDetectedPlatform] = useState<BasecampPlatform>(
    detectedPlatformOverride ?? 'unknown'
  )
  const [hasAttemptedLaunch, setHasAttemptedLaunch] = useState(false)

  useEffect(() => {
    if (detectedPlatformOverride) {
      setDetectedPlatform(detectedPlatformOverride)
      return
    }
    const nav = navigator as NavigatorWithUserAgentData
    const platform = detectBasecampPlatform({
      platform: nav.userAgentData?.platform ?? navigator.platform,
      userAgent: navigator.userAgent,
    })
    setDetectedPlatform(platform)
  }, [detectedPlatformOverride])

  useEffect(() => {
    setHasAttemptedLaunch(false)
  }, [card?.action.href])

  useEffect(() => {
    if (!card) {
      return
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [card, onClose])

  if (!card) {
    return null
  }

  const isWindowsSupported = card.platforms.includes('windows')
  const showWindowsWarning =
    detectedPlatform === 'windows' && !isWindowsSupported
  const isLinuxClient = detectedPlatform === 'linux'
  const isBlockchainApp = card.categories.includes('blockchain')

  const heading = formatLaunchCopy(copy.title, { app: card.title })
  const openActionLabel = formatLaunchCopy(copy.openAction, { app: card.title })
  const launchFeedback = formatLaunchCopy(copy.launchFeedback, {
    uri: card.action.href,
  })
  const windowsWarning = formatLaunchCopy(copy.windowsUnavailableNote, {
    app: card.title,
  })

  function handleJumpToInstall(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    onClose({ restoreFocus: false })
    window.requestAnimationFrame(() => {
      const target = document.getElementById('get-started')
      if (!target) {
        return
      }
      const nextUrl = `${window.location.pathname}${window.location.search}#get-started`
      window.history.replaceState(null, '', nextUrl)
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <div
      className="bc-launch-backdrop cursor-pointer"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bc-launch-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="bc-launch-header">
          <div className="bc-launch-app">
            <div
              className={`bc-launch-icon ${
                card.iconBackground === 'dark' ? 'bc-app-icon-dark' : ''
              }`}
            >
              <Image src={card.icon} alt="" width={44} height={44} />
            </div>
            <div>
              <span className="bc-launch-eyebrow">{copy.eyebrow}</span>
              <h3 id={titleId} className="bc-launch-title">
                {heading}
              </h3>
            </div>
          </div>
          <button
            type="button"
            className="bc-launch-close cursor-pointer"
            aria-label={copy.closeLabel}
            onClick={() => onClose()}
          >
            <XIcon size={12} />
          </button>
        </div>

        <p className="bc-launch-subtitle">{copy.subtitle}</p>

        <div className="bc-launch-platforms">
          <span className="bc-launch-platforms-label">
            {copy.platformsLabel}
          </span>
          <ul className="bc-launch-platform-list">
            {BASECAMP_APP_PLATFORMS.map((platform) => {
              const supported = card.platforms.includes(platform)
              const label = copy.platformNames[platform]
              const isCurrent = detectedPlatform === platform
              return (
                <li
                  key={platform}
                  className={`bc-launch-platform-pill ${
                    supported ? 'is-supported' : 'is-unavailable'
                  } ${isCurrent ? 'is-current' : ''}`}
                >
                  {supported ? (
                    <BasecampCheckIcon className="bc-launch-platform-check" />
                  ) : (
                    <XIcon size={8} className="bc-launch-platform-x" />
                  )}
                  <span>{label}</span>
                  {!supported && (
                    <span className="bc-launch-platform-note">
                      · {copy.unavailableSuffix}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>

        {showWindowsWarning && (
          <div className="bc-launch-warning" role="note">
            {windowsWarning}
          </div>
        )}

        <div className="bc-launch-primary-group">
          <a
            href={card.action.href}
            className={`bc-button bc-button-orange bc-launch-primary cursor-pointer ${
              showWindowsWarning ? 'is-muted' : ''
            }`}
            onClick={() => setHasAttemptedLaunch(true)}
          >
            {openActionLabel}
          </a>
          <div
            className={`bc-launch-feedback ${
              hasAttemptedLaunch ? 'is-visible' : ''
            }`}
            aria-live="polite"
          >
            {hasAttemptedLaunch ? launchFeedback : null}
          </div>
        </div>

        <p className={`bc-launch-linux-note ${isLinuxClient ? 'is-highlighted' : ''}`}>
          {copy.linuxNote}
        </p>

        <div className="bc-launch-fallback">
          <span className="bc-launch-fallback-prompt">
            {copy.installPrompt}
          </span>
          <div className="bc-launch-fallback-actions">
            <InstallLink
              cta={copy.installAction}
              className="bc-launch-install-button"
              purpose={isBlockchainApp ? 'blockchain' : undefined}
            />
            <a
              href="#get-started"
              className="bc-launch-install-section cursor-pointer"
              onClick={handleJumpToInstall}
            >
              {copy.installSectionLink}
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
