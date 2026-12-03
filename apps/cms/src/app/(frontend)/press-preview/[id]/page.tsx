import config from '@payload-config'
import {
  RichText,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'
import type { ComponentProps } from 'react'
import Image from 'next/image'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import styles from './preview.module.css'

export const metadata = {
  title: 'Press draft preview',
  robots: { index: false, follow: false },
}

type DocumentText = ComponentProps<typeof RichText>['data']

function DraftText({ data }: { data: DocumentText }) {
  const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    blocks: {
      Code: ({ node }) => (
        <pre>
          <code>{String(node.fields.code ?? '')}</code>
        </pre>
      ),
      pressVideo: ({ node }) => {
        const id = String(node.fields.videoId)
        if (!/^[\w-]{11}$/.test(id)) return null
        return (
          <iframe
            title={String(node.fields.title)}
            src={`https://www.youtube-nocookie.com/embed/${id}`}
            allowFullScreen
          />
        )
      },
    },
    inlineBlocks: {
      pressFootnote: ({ node }) => (
        <span className={styles.note} title="Footnote">
          (
          <RichText
            data={node.fields.note as DocumentText}
            disableContainer
            converters={{
              paragraph: ({ node, nodesToJSX }) => (
                <span>{nodesToJSX({ nodes: node.children })} </span>
              ),
            }}
          />
          )
        </span>
      ),
    },
  })
  return <RichText data={data} converters={converters} />
}

export default async function PressPreview({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) notFound()
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) redirect(`/admin/login?redirect=/press-preview/${id}`)
  const {
    docs: [draft],
  } = await payload.find({
    collection: 'press-drafts',
    where: { id: { equals: Number(id) } },
    limit: 1,
    depth: 1,
    user,
    overrideAccess: false,
  })
  if (!draft) notFound()
  const cover = typeof draft.coverImage === 'object' ? draft.coverImage : null
  const authors = draft.authors?.flatMap((author) =>
    typeof author === 'object' ? [author.name] : []
  )
  const show = typeof draft.podcastShow === 'object' ? draft.podcastShow : null
  return (
    <main className={styles.preview}>
      <a href={`/admin/collections/press-drafts/${id}`}>Back to draft</a>
      <header>
        <small>
          {draft.kind === 'article' ? 'Article' : 'Podcast episode'} draft
          preview
        </small>
        <h1>{draft.title}</h1>
        {draft.subtitle && <p>{draft.subtitle}</p>}
        {authors?.length ? <p>{authors.join(', ')}</p> : null}
        {show && (
          <p>
            {show.name}
            {draft.episodeNumber != null && ` / Episode ${draft.episodeNumber}`}
          </p>
        )}
        {cover?.url && (
          <Image
            unoptimized
            src={cover.url}
            width={cover.width ?? 480}
            height={cover.height ?? 270}
            alt={cover.alt}
          />
        )}
        {draft.channels?.length ? (
          <nav aria-label="Listen to the episode">
            {draft.channels.map(
              (channel) =>
                /^https?:\/\//i.test(channel.link) && (
                  <a key={channel.id ?? channel.link} href={channel.link}>
                    {channel.channel ?? channel.link}
                  </a>
                )
            )}
          </nav>
        ) : null}
      </header>
      {[draft.summary, draft.body, draft.credits].map(
        (data, i) => data && <DraftText key={i} data={data} />
      )}
    </main>
  )
}
