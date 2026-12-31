'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  resolveBasecampDownloadFile,
  type BasecampDownloadFile,
} from '@/lib/basecamp-download-file'

import { BasecampDownloadDialog } from './basecamp-download-dialog'

/**
 * Lets any Basecamp download link start its download, then shows the next
 * steps for that file's system. Links to the release page are left alone.
 */
export default function BasecampDownloadGuide() {
  const [file, setFile] = useState<BasecampDownloadFile | null>(null)
  const triggerRef = useRef<HTMLAnchorElement | null>(null)

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !(event.target instanceof Element)) return

      const anchor = event.target.closest('a[href]')
      if (!(anchor instanceof HTMLAnchorElement)) return
      if (anchor.closest('[data-basecamp-download-dialog]')) return

      const nextFile = resolveBasecampDownloadFile(anchor.href)
      if (!nextFile) return

      triggerRef.current = anchor
      setFile(nextFile)
    }

    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  const close = useCallback(() => {
    setFile(null)
    triggerRef.current?.focus()
  }, [])

  return file ? <BasecampDownloadDialog file={file} onClose={close} /> : null
}
