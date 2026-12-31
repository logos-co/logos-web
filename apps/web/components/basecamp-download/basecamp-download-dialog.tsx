'use client'

import { useEffect, useId, useRef } from 'react'
import { useTranslations } from 'next-intl'

import { XIcon } from '@acid-info/logos-ui'

import { EXTERNAL_URLS } from '@/constants/routes'
import type { BasecampDownloadFile } from '@/lib/basecamp-download-file'

import { BasecampDownloadSteps } from './basecamp-download-steps'

interface BasecampDownloadDialogProps {
  file: BasecampDownloadFile
  onClose: () => void
}

const LINK_CLASS_NAME =
  'cursor-pointer underline underline-offset-2 transition-opacity hover:opacity-60'

export function BasecampDownloadDialog({
  file,
  onClose,
}: BasecampDownloadDialogProps) {
  const t = useTranslations('basecampDownload')
  const titleId = useId()
  const dialogRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[80] flex cursor-pointer items-center justify-center bg-brand-dark-green/60 p-3 md:p-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        data-basecamp-download-dialog
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[calc(100dvh-24px)] w-full max-w-[560px] cursor-default flex-col border border-brand-dark-green bg-accent-tan text-brand-dark-green shadow-2xl outline-none"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-brand-dark-green px-4 py-4 md:px-6">
          <div className="flex flex-col gap-2">
            <h2
              id={titleId}
              className="font-display text-[24px] leading-[1.1] tracking-[-0.02em]"
            >
              {t('title')}
            </h2>
            <p className="font-mono-body text-[12px] leading-[1.4]">
              {t.rich('retry', {
                link: (chunks) => (
                  <a href={file.href} className={LINK_CLASS_NAME}>
                    {chunks}
                  </a>
                ),
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center border border-brand-dark-green transition-colors hover:bg-brand-dark-green hover:text-brand-off-white"
          >
            <XIcon size={13} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 text-[14px] leading-[1.5] md:px-6">
          <h3 className="mb-3 font-mono text-[10px] leading-[1.3] font-medium uppercase">
            {t('nextSteps')}
          </h3>
          <BasecampDownloadSteps file={file} />
          <p className="mt-5 border-t border-brand-dark-green/30 pt-4">
            {t.rich('release', {
              link: (chunks) => (
                <a
                  href={EXTERNAL_URLS.basecampReleaseNotes}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_CLASS_NAME}
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </div>
      </section>
    </div>
  )
}
