'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import {
  buildInteractiveDocument,
  INTERACTIVE_FRAME_SANDBOX,
  measureFrame,
  observeInteractiveFrame,
  probeHostStorage,
  type FrameSize,
  type HostStorage,
} from '../content'
import { useMediaRenderer } from '../renderer'

interface HtmlDocumentEmbedProps {
  fallbackTitle: string
  html: string
  title?: string
  height?: number
}

interface FrameContext {
  storage: HostStorage
  size: FrameSize
}

export function HtmlDocumentEmbed({
  fallbackTitle,
  html,
  title,
  height: fixedHeight,
}: HtmlDocumentEmbedProps) {
  const { routes } = useMediaRenderer()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(fixedHeight ?? 480)
  // Only the browser knows what logos.co allows and how big the frame is, so
  // the article loads after mount, once, with both.
  const [context, setContext] = useState<FrameContext | null>(null)
  const srcDoc = useMemo(
    () =>
      context
        ? buildInteractiveDocument(html, routes, context.storage, context.size)
        : undefined,
    [html, routes, context]
  )

  useEffect(() => {
    const iframe = iframeRef.current
    const view = iframe?.ownerDocument.defaultView
    if (!iframe || !view) return
    setContext({ storage: probeHostStorage(view), size: measureFrame(iframe) })
  }, [])

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return
    return observeInteractiveFrame(
      iframe,
      fixedHeight == null ? setHeight : undefined
    )
  }, [html, fixedHeight])

  return (
    <iframe
      ref={iframeRef}
      title={title || fallbackTitle}
      srcDoc={srcDoc}
      sandbox={INTERACTIVE_FRAME_SANDBOX}
      className="media-detail-interactive"
      style={{ height: fixedHeight ?? height }}
    />
  )
}
