'use client'

import { type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import { XIcon } from '@acid-info/logos-ui'

import {
  detectBasecampPlatform,
  type BasecampPlatform,
} from '@/lib/basecamp-download-target'

import type { Renewal } from './atoms'
import {
  buildAppQueryUrl,
  extractBasecampAppPackage,
  formatLaunchCopy,
  formatPlatformList,
  isMobileDevice,
} from './app-launch'

type AppCard = Renewal['apps']['cards'][number]
type LaunchDialogCopy = Renewal['apps']['launchDialog']

interface AppLaunchDialogProps {
  card: AppCard | null
  copy: LaunchDialogCopy
  onClose: (options?: { restoreFocus?: boolean }) => void
  detectedPlatformOverride?: BasecampPlatform | 'mobile'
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
  const [detectedPlatform, setDetectedPlatform] = useState<
    BasecampPlatform | 'mobile'
  >(detectedPlatformOverride ?? 'unknown')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle'
  )

  useEffect(() => {
    if (detectedPlatformOverride) {
      setDetectedPlatform(detectedPlatformOverride)
      return
    }
    const nav = navigator as NavigatorWithUserAgentData
    const platformName = nav.userAgentData?.platform ?? navigator.platform
    const platform = isMobileDevice(
      navigator.platform,
      navigator.userAgent,
      navigator.maxTouchPoints
    )
      ? 'mobile'
      : detectBasecampPlatform({
          platform: platformName,
          userAgent: navigator.userAgent,
        })
    setDetectedPlatform(platform)
  }, [detectedPlatformOverride])

  useEffect(() => {
    setCopyStatus('idle')
  }, [card])

  useEffect(() => {
    if (copyStatus !== 'copied') return
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [copyStatus])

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

  const heading = formatLaunchCopy(copy.title, { app: card.title })
  const packageName = extractBasecampAppPackage(card.action.href)
  const openActionLabel = formatLaunchCopy(copy.openAction, { app: card.title })
  const showWindowsUnavailable =
    detectedPlatform === 'windows' && !card.platforms.includes('windows')
  const formattedPlatforms = formatPlatformList(
    card.platforms.map((platform) => copy.platformNames[platform])
  )
  const platformLine =
    detectedPlatform === 'mobile'
      ? formatLaunchCopy(copy.mobileNote, {
          platforms: formatPlatformList(
            card.platforms.map((platform) => copy.platformNames[platform]),
            'or'
          ),
        })
      : showWindowsUnavailable
        ? formatLaunchCopy(copy.windowsUnavailableNote, {
            app: card.title,
            platforms: formattedPlatforms,
          })
        : formatLaunchCopy(copy.platformsSummary, {
            platforms: formattedPlatforms,
          })
  const showLinuxNote = detectedPlatform === 'linux'

  async function handleCopyLink() {
    const path = buildAppQueryUrl(window.location.href, packageName)
    try {
      await navigator.clipboard.writeText(
        new URL(path, window.location.origin).href
      )
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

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
          <div className="bc-launch-heading">
            <h3 id={titleId} className="bc-launch-title">
              {heading}
            </h3>
            <p className="bc-launch-platforms">{platformLine}</p>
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

        {detectedPlatform === 'mobile' ? (
          <>
            <button
              type="button"
              className="bc-button bc-button-orange bc-launch-primary cursor-pointer"
              onClick={handleCopyLink}
            >
              {copyStatus === 'copied' ? copy.copied : copy.copyLink}
            </button>
            {copyStatus === 'error' && (
              <p className="bc-launch-note" role="alert">
                {copy.copyError}
              </p>
            )}
          </>
        ) : showWindowsUnavailable ? (
          <a
            href="#get-started"
            className="bc-button bc-button-orange bc-launch-primary cursor-pointer"
            onClick={handleJumpToInstall}
          >
            {copy.installLink}
          </a>
        ) : (
          <>
            <a
              href={card.action.href}
              className="bc-button bc-button-orange bc-launch-primary cursor-pointer"
            >
              {openActionLabel}
            </a>

            <p className="bc-launch-fallback">
              <span>{copy.installPrompt}</span>{' '}
              <a
                href="#get-started"
                className="bc-launch-install-link cursor-pointer"
                onClick={handleJumpToInstall}
              >
                {copy.installLink}
              </a>
            </p>
          </>
        )}

        {showLinuxNote && <p className="bc-launch-note">{copy.linuxNote}</p>}
      </div>
    </div>
  )
}
