import { notFound } from 'next/navigation'

import { PressArticlePreviewPage } from '@/components/press-preview/press-preview'
import { pressPreviewCopy } from '@/components/press-preview/copy'
import { pressPreviewWebUrl } from '@/components/press-preview/web-url'
import { buildPressArticlePreview } from '@/services/press/preview'

import { requirePreviewSession } from '../../session'

export const dynamic = 'force-dynamic'

export default async function ArticlePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await requirePreviewSession(`/preview/article/${id}`)
  const doc = await payload.findByID({
    collection: 'press-articles',
    id,
    depth: 0,
    draft: true,
    overrideAccess: true,
    disableErrors: true,
  })
  if (!doc) notFound()
  const data = doc as unknown as Record<string, unknown>

  return (
    <PressArticlePreviewPage
      initialDoc={data}
      initialPreview={await buildPressArticlePreview(payload, undefined, data)}
      copy={pressPreviewCopy}
      serverURL={payload.config.serverURL}
      webURL={pressPreviewWebUrl()}
    />
  )
}
