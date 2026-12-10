import { notFound } from 'next/navigation'

import { PressEpisodePreviewPage } from '@/components/press-preview/press-preview'
import { pressPreviewCopy } from '@/components/press-preview/copy'
import { pressPreviewWebUrl } from '@/components/press-preview/web-url'
import { buildPressEpisodePreview } from '@/services/press/preview'

import { requirePreviewSession } from '../../session'

export const dynamic = 'force-dynamic'

export default async function EpisodePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await requirePreviewSession(`/preview/episode/${id}`)
  const doc = await payload.findByID({
    collection: 'press-episodes',
    id,
    depth: 0,
    draft: true,
    overrideAccess: true,
    disableErrors: true,
  })
  if (!doc) notFound()
  const data = doc as unknown as Record<string, unknown>

  return (
    <PressEpisodePreviewPage
      initialDoc={data}
      initialPreview={await buildPressEpisodePreview(payload, undefined, data)}
      copy={pressPreviewCopy}
      serverURL={payload.config.serverURL}
      webURL={pressPreviewWebUrl()}
    />
  )
}
