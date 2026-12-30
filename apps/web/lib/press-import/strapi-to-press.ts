import {
  PRESS_AUTHORS_PATH,
  PRESS_POST_FILES,
  PRESS_TAGS_PATH,
  PRESS_UPLOAD_PREFIX,
  pressArticleDir,
  pressArticleIndexSchema,
  pressAuthorsFileSchema,
  pressChannelNameSchema,
  pressEpisodeDir,
  pressEpisodeIndexSchema,
  pressShowPath,
  pressShowSchema,
  pressTagsFileSchema,
  type PressBlock,
  type PressImage,
  type PressPostRef,
} from '@repo/content/schemas'

import { stripBlogHtml } from '@repo/media/content'
import { toHtmlFile } from './html-blocks'
import { WAKU_BLOG_ARTICLES } from './waku-blog-articles'

export const STRAPI_ORIGIN = 'https://cms-press.logos.co'
export const STRAPI_UPLOAD_URL =
  /https:\/\/cms-press\.logos\.co\/uploads\/([^"'\s<>)?#&]+)/g

export interface StrapiImage {
  url: string
  width?: number | null
  height?: number | null
  caption?: string | null
  alternativeText?: string | null
}

type Relation<T> = { data?: T | null } | null | undefined
type Ref = { id: string }

export interface StrapiPost {
  id: string
  attributes: {
    type: 'Article' | 'Episode'
    title: string
    subtitle?: string | null
    summary?: string | null
    slug: string
    featured?: boolean | null
    episode_number?: number | null
    discourse_topic_id?: number | null
    publish_date?: string | null
    publishedAt?: string | null
    body?: string | null
    credits?: string | null
    cover_image?: Relation<{ attributes: StrapiImage }>
    og_image?: Relation<{ attributes: StrapiImage }>
    html_file?: Relation<{ attributes: { url: string } }>
    tags?: Relation<Ref[]>
    authors?: Relation<Ref[]>
    podcast_show?: Relation<Ref>
    channel?: Array<{ channel?: string | null; link?: string | null }> | null
    blocks?: Array<{
      __typename?: string
      body?: string | null
      code?: string | null
      language?: string | null
      title?: string | null
      full_html?: string | null
      html?: string | null
      css?: string | null
      js?: string | null
      height?: number | null
    }> | null
    related_posts?: Relation<Ref[]>
  }
}

export interface StrapiShow {
  id: string
  attributes: {
    name: string
    slug: string
    description?: string | null
    logo?: Relation<{ attributes: StrapiImage }>
    hosts?: Relation<Ref[]>
  }
}

export interface StrapiNamed {
  id: string
  attributes: { name: string; avatar?: Relation<{ attributes: StrapiImage }> }
}

export interface StrapiArchive {
  posts: StrapiPost[]
  shows: StrapiShow[]
  authors: StrapiNamed[]
  tags: StrapiNamed[]
  htmlFiles: Map<string, string>
}

export interface LocalUpload {
  name: string
  width?: number
  height?: number
}

export type UploadLookup = (strapiPath: string) => LocalUpload | undefined

export const strapiUploadPath = (url: string): string => {
  const path = new URL(url, STRAPI_ORIGIN).pathname
  if (!path.startsWith('/uploads/') || path.slice(9).includes('/'))
    throw new Error(`Not a Strapi upload: ${url}`)
  return path
}

export const collectUploadPaths = (archive: StrapiArchive): string[] => {
  const paths = new Set<string>()
  const addImage = (image: Relation<{ attributes: StrapiImage }>) => {
    if (image?.data) paths.add(strapiUploadPath(image.data.attributes.url))
  }
  const addHtml = (html?: string | null) => {
    for (const match of (html ?? '').matchAll(STRAPI_UPLOAD_URL))
      paths.add(`/uploads/${match[1]}`)
  }
  for (const { attributes: post } of archive.posts) {
    addImage(post.cover_image)
    addImage(post.og_image)
    addHtml(post.summary)
    addHtml(post.html_file?.data ? '' : post.body)
    addHtml(post.credits)
    post.blocks?.forEach((block) =>
      [block.body, block.full_html, block.html, block.css, block.js].forEach(
        addHtml
      )
    )
  }
  for (const show of archive.shows) {
    addImage(show.attributes.logo)
    addHtml(show.attributes.description)
  }
  archive.authors.forEach((author) => addImage(author.attributes.avatar))
  for (const html of archive.htmlFiles.values()) addHtml(html)
  return [...paths].sort()
}

export const slugifyName = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const assignSlugs = (records: readonly StrapiNamed[]) => {
  const slugs = new Map<string, string>()
  const used = new Set<string>()
  const byId = [...records].sort((a, b) => Number(a.id) - Number(b.id))
  for (const record of byId) {
    const base = slugifyName(record.attributes.name) || `item-${record.id}`
    const slug = used.has(base) ? `${base}-${record.id}` : base
    used.add(slug)
    slugs.set(record.id, slug)
  }
  return slugs
}

const present = (value: string | null | undefined): string | undefined =>
  value === null || value === undefined || value === '' ? undefined : value

export interface PressImportResult {
  files: Map<string, string>
  skipped: string[]
}

export const strapiToPress = (
  archive: StrapiArchive,
  upload: UploadLookup
): PressImportResult => {
  const files = new Map<string, string>()
  const skipped: string[] = []
  const json = (path: string, value: unknown) =>
    files.set(path, `${JSON.stringify(value, null, 2)}\n`)
  const rewrite = (html: string): string =>
    html.replace(STRAPI_UPLOAD_URL, (_match, name: string) => {
      const local = upload(`/uploads/${name}`)
      if (!local) throw new Error(`Inline upload is missing: ${name}`)
      return `${PRESS_UPLOAD_PREFIX}${local.name}`
    })
  const rich = (html: string | null | undefined): string | undefined => {
    const value = present(html)
    return value === undefined ? undefined : rewrite(value)
  }
  const image = (
    relation: Relation<{ attributes: StrapiImage }>
  ): PressImage | undefined => {
    const attrs = relation?.data?.attributes
    if (!attrs) return undefined
    const local = upload(strapiUploadPath(attrs.url))
    if (!local) {
      skipped.push(`missing upload ${attrs.url}`)
      return undefined
    }
    const width = attrs.width || local.width
    const height = attrs.height || local.height
    if (!width || !height)
      throw new Error(`No dimensions for upload ${attrs.url}`)
    const caption = stripBlogHtml(attrs.caption ?? '')
    return {
      src: `${PRESS_UPLOAD_PREFIX}${local.name}`,
      alt: attrs.alternativeText ?? '',
      width,
      height,
      ...(caption && { caption }),
    }
  }

  const authorSlugs = assignSlugs(archive.authors)
  const tagSlugs = assignSlugs(archive.tags)
  const shows = new Map(
    archive.shows.map((show) => [show.id, show.attributes.slug])
  )
  const posts = new Map(archive.posts.map((post) => [post.id, post]))
  const ids = (relation: Relation<Ref[]>) =>
    (relation?.data ?? []).map((ref) => ref.id)
  const slugsOf = (
    relation: Relation<Ref[]>,
    slugs: Map<string, string>,
    what: string
  ) =>
    ids(relation).map((id) => {
      const slug = slugs.get(id)
      if (!slug) throw new Error(`Unknown ${what} ${id}`)
      return slug
    })
  const refOf = (post: StrapiPost): PressPostRef => {
    if (post.attributes.type === 'Article')
      return { type: 'article', slug: post.attributes.slug }
    const show = shows.get(post.attributes.podcast_show?.data?.id ?? '')
    if (!show) throw new Error(`Episode ${post.attributes.slug} has no show`)
    return { type: 'episode', show, slug: post.attributes.slug }
  }

  const sortedNames = (
    records: readonly StrapiNamed[],
    slugs: Map<string, string>,
    withAvatar: boolean
  ) =>
    records
      .map((record) => ({
        slug: slugs.get(record.id)!,
        name: record.attributes.name,
        legacyId: Number(record.id),
        ...(withAvatar && { avatar: image(record.attributes.avatar) }),
      }))
      .sort((a, b) => a.slug.localeCompare(b.slug))

  json(
    PRESS_AUTHORS_PATH,
    pressAuthorsFileSchema.parse({
      schemaVersion: 1,
      language: 'en',
      items: sortedNames(archive.authors, authorSlugs, true),
    })
  )
  json(
    PRESS_TAGS_PATH,
    pressTagsFileSchema.parse({
      schemaVersion: 1,
      language: 'en',
      items: sortedNames(archive.tags, tagSlugs, false),
    })
  )
  for (const show of archive.shows)
    json(
      pressShowPath(show.attributes.slug),
      pressShowSchema.parse({
        schemaVersion: 1,
        legacyId: Number(show.id),
        slug: show.attributes.slug,
        title: show.attributes.name,
        description: rich(show.attributes.description) ?? '',
        logo: image(show.attributes.logo),
        hosts: slugsOf(show.attributes.hosts, authorSlugs, 'author'),
      })
    )

  for (const post of archive.posts) {
    const attrs = post.attributes
    if (!attrs.publish_date) {
      skipped.push(`${attrs.slug}: no publish date`)
      continue
    }
    const htmlFile = attrs.html_file?.data?.attributes.url
    const blocks: PressBlock[] = htmlFile
      ? [
          {
            type: 'interactive-embed',
            title: attrs.title,
            fullHtml: archive.htmlFiles.get(htmlFile)!,
            html: '',
          },
        ]
      : (attrs.blocks ?? []).flatMap((block): PressBlock[] => {
          if (block.__typename === 'ComponentBlocksRichText')
            return [{ type: 'rich-text', body: rich(block.body) ?? '' }]
          if (block.__typename === 'ComponentBlocksCodeBlock')
            return [
              {
                type: 'code-block',
                language: present(block.language),
                code: block.code ?? '',
              },
            ]
          if (block.__typename === 'ComponentBlocksInteractiveEmbed')
            return [
              {
                type: 'interactive-embed',
                title: present(block.title),
                fullHtml: rich(block.full_html),
                html: rich(block.html) ?? '',
                css: present(block.css),
                js: present(block.js),
                height: block.height ?? undefined,
              },
            ]
          return []
        })
    const relatedPosts = ids(attrs.related_posts)
      .map((id) => posts.get(id))
      .filter(
        (related): related is StrapiPost =>
          related !== undefined && related.attributes.type === attrs.type
      )
      .map(refOf)
    const base = {
      schemaVersion: 1,
      legacyId: Number(post.id),
      slug: attrs.slug,
      title: attrs.title,
      subtitle: present(attrs.subtitle),
      summary: rich(attrs.summary),
      publishedAt: `${attrs.publish_date}T00:00:00.000Z`,
      authors: slugsOf(attrs.authors, authorSlugs, 'author'),
      tags: slugsOf(attrs.tags, tagSlugs, 'tag'),
      coverImage: image(attrs.cover_image),
      ogImage: image(attrs.og_image),
      featured: attrs.featured ?? false,
      discourseTopicId: attrs.discourse_topic_id ?? undefined,
      relatedPosts,
      blocks,
    }
    const body = htmlFile ? undefined : rich(attrs.body)
    const ref = refOf(post)
    if (ref.type === 'article') {
      const dir = pressArticleDir(ref.slug)
      json(
        `${dir}/${PRESS_POST_FILES.index}`,
        pressArticleIndexSchema.parse({
          ...base,
          ...(WAKU_BLOG_ARTICLES.has(ref.slug) && { fromWakuBlog: true }),
        })
      )
      if (body) files.set(`${dir}/${PRESS_POST_FILES.body}`, toHtmlFile(body))
      continue
    }
    const dir = pressEpisodeDir(ref.show, ref.slug)
    json(
      `${dir}/${PRESS_POST_FILES.index}`,
      pressEpisodeIndexSchema.parse({
        ...base,
        show: ref.show,
        episodeNumber: attrs.episode_number ?? undefined,
        channels: (attrs.channel ?? [])
          .filter((channel) => channel.channel && channel.link)
          .map((channel) => ({
            name: pressChannelNameSchema.parse(channel.channel),
            url: channel.link,
          })),
        credits: rich(attrs.credits),
      })
    )
    if (body) files.set(`${dir}/${PRESS_POST_FILES.body}`, toHtmlFile(body))
  }
  return { files, skipped }
}
