import type { DefaultServerCellComponentProps } from 'payload'

export async function PressThumbnailCell({
  cellData,
  payload,
}: DefaultServerCellComponentProps) {
  const id =
    typeof cellData === 'object' && cellData !== null
      ? (cellData as { id?: unknown }).id
      : cellData
  if (typeof id !== 'number' && typeof id !== 'string') {
    return <span className="press-thumbnail press-thumbnail--empty" />
  }
  const media = await payload
    .findByID({ collection: 'media', id, depth: 0, disableErrors: true })
    .catch(() => null)
  const url = media?.thumbnailURL ?? media?.url
  if (!url) return <span className="press-thumbnail press-thumbnail--empty" />
  return (
    <img
      className="press-thumbnail"
      src={url}
      alt=""
      width={32}
      height={32}
      loading="lazy"
    />
  )
}
