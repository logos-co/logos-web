import type {
  BlogArticleDetail,
  BlogImage,
  BlogPodcastDetail,
  BlogPodcastShow,
  BlogPostMeta,
} from '@repo/media/content'

type MediaPost = BlogArticleDetail | BlogPodcastDetail

type Rewrite = (html: string) => string
type ImageRewrite = (image: BlogImage | null | undefined) => BlogImage | null

interface PostRewrites {
  html: Rewrite
  image: ImageRewrite
}

const optional = (value: string | undefined, rewrite: Rewrite) =>
  value === undefined ? undefined : rewrite(value)

const meta = <T extends BlogPostMeta>(post: T, rewrites: PostRewrites): T => ({
  ...post,
  summaryHtml: optional(post.summaryHtml, rewrites.html),
  coverImage: rewrites.image(post.coverImage),
  ogImage: rewrites.image(post.ogImage),
})

const show = (
  value: BlogPodcastShow | undefined,
  rewrites: PostRewrites
): BlogPodcastShow | undefined =>
  value && {
    ...value,
    description: rewrites.html(value.description),
    logo: rewrites.image(value.logo),
  }

export const rewritePost = <T extends MediaPost>(
  post: T,
  rewrites: PostRewrites
): T => {
  const base = {
    ...meta(post, rewrites),
    bodyHtml: optional(post.bodyHtml, rewrites.html),
    footnotes: post.footnotes.map((note) => ({
      ...note,
      valueHTML: rewrites.html(note.valueHTML),
    })),
    blocks: post.blocks?.map((block) =>
      block.type === 'rich-text'
        ? { ...block, body: rewrites.html(block.body) }
        : block
    ),
  }
  if (post.type === 'article')
    return {
      ...base,
      relatedArticles: post.relatedArticles.map((item) => meta(item, rewrites)),
      articlesFromSameAuthors: post.articlesFromSameAuthors.map((item) =>
        meta(item, rewrites)
      ),
    } as T
  return {
    ...base,
    creditsHtml: optional(post.creditsHtml, rewrites.html),
    show: show(post.show, rewrites),
    relatedEpisodes: post.relatedEpisodes.map((item) => meta(item, rewrites)),
  } as T
}

const keepImage: ImageRewrite = (image) => image ?? null

export const withSiteLinks = <T extends MediaPost>(
  post: T,
  webURL: string
): T =>
  rewritePost(post, {
    image: keepImage,
    html: (html) =>
      html.replace(/(<a\b[^>]*\shref=")\/(?!\/)/gi, `$1${webURL}/`),
  })

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const withUploadImages = <T extends MediaPost>(
  post: T,
  images: Readonly<Record<string, string>>,
  serverURL: string
): T => {
  const entries = Object.entries(images).map(
    ([publicPath, url]) =>
      [publicPath, url.startsWith('/') ? `${serverURL}${url}` : url] as const
  )
  if (entries.length === 0) return post
  const lookup = new Map(entries)
  const sources = new RegExp(
    `(\\ssrc=")(${entries.map(([path]) => escapeRegExp(path)).join('|')})"`,
    'g'
  )
  return rewritePost(post, {
    html: (html) =>
      html.replace(
        sources,
        (_, attr: string, path: string) => `${attr}${lookup.get(path) ?? path}"`
      ),
    image: (image) => {
      if (!image) return null
      const url = lookup.get(image.url)
      return url ? { ...image, url, srcSet: undefined } : image
    },
  })
}
