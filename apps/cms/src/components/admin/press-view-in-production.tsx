'use client'

import { PopupList, useDocumentInfo } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { PRESS_PUBLISH_DONE_EVENT } from './press-publish-actions'

export const PressViewInProduction = () => {
  const { collectionSlug, id, lastUpdateTime } = useDocumentInfo()
  const [liveUrl, setLiveUrl] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const refresh = () => setRefreshKey((key) => key + 1)
    window.addEventListener(PRESS_PUBLISH_DONE_EVENT, refresh)
    return () => window.removeEventListener(PRESS_PUBLISH_DONE_EVENT, refresh)
  }, [])

  useEffect(() => {
    if (!collectionSlug || id === undefined || id === null) return
    let cancelled = false
    const params = new URLSearchParams({
      collection: collectionSlug,
      id: String(id),
    })
    void fetch(`/api/press-publish?${params.toString()}`, {
      credentials: 'same-origin',
    })
      .then(async (response) => {
        const json = (await response.json()) as { liveUrl?: string }
        if (!cancelled) setLiveUrl(response.ok ? (json.liveUrl ?? null) : null)
      })
      .catch(() => {
        if (!cancelled) setLiveUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [collectionSlug, id, lastUpdateTime, refreshKey])

  if (!liveUrl) return null

  return (
    <PopupList.Button
      id="action-view-in-production"
      onClick={() => window.open(liveUrl, '_blank', 'noopener,noreferrer')}
    >
      View in production
    </PopupList.Button>
  )
}
