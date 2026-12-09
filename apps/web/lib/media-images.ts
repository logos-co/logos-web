import { rehype } from 'rehype'

import {
  MEDIA_BODY_IMAGE_SIZES,
  type BlogArticleDetail,
  type BlogContentBlock,
  type BlogDynamicBlock,
  type BlogImage,
  type BlogPodcastDetail,
} from '@repo/media/content'
import { PRESS_UPLOAD_PREFIX } from '@repo/content/schemas'

/**
 * Press uploads in public/cms/uploads are often 1-2 MB PNGs for a 700px
 * column. scripts/generate-media-assets.ts writes resized WebP copies under
 * public/media-images and a manifest keyed by the upload path; these helpers
 * point the media pages at those copies.
 */

export const MEDIA_IMAGE_DIR = 'media-images'
/** One copy for phones, one for retina desktops at the 700px column. */
export const MEDIA_IMAGE_WIDTHS = [750, 1400] as const

export interface MediaImageVariant {
  width: number
  /** File name inside public/media-images. */
  file: string
}

export interface MediaImageEntry {
  width: number
  height: number
  /** Narrowest first. */
  variants: ReadonlyArray<MediaImageVariant>
}

export type MediaImageManifest = Readonly<Record<string, MediaImageEntry>>

type MediaPost = BlogArticleDetail | BlogPodcastDetail
type HtmlNode = ReturnType<typeof rehype.parse>['children'][number]
type HtmlElement = Extract<HtmlNode, { type: 'element' }>

const imageHtml = rehype().data('settings', { fragment: true }).freeze()

export function pressUploadPath(src: string): string | null {
  return src.startsWith(PRESS_UPLOAD_PREFIX) && !src.includes('..') ? src : null
}

const variantUrl = (variant: MediaImageVariant, basePath: string): string =>
  `${basePath}/${MEDIA_IMAGE_DIR}/${variant.file}`

const variantSrcSet = (entry: MediaImageEntry, basePath: string): string =>
  entry.variants
    .map((variant) => `${variantUrl(variant, basePath)} ${variant.width}w`)
    .join(', ')

function manifestEntry(
  src: string,
  manifest: MediaImageManifest
): MediaImageEntry | undefined {
  const url = pressUploadPath(src)
  const entry = url ? manifest[url] : undefined
  return entry && entry.variants.length > 0 ? entry : undefined
}

export function optimizeMediaImage<T extends BlogImage>(
  image: T | null | undefined,
  manifest: MediaImageManifest,
  basePath = ''
): T | null | undefined {
  const entry = image ? manifestEntry(image.url, manifest) : undefined
  if (!image || !entry) return image

  return {
    ...image,
    url: variantUrl(entry.variants[0]!, basePath),
    srcSet: variantSrcSet(entry, basePath),
    width: entry.width,
    height: entry.height,
  }
}

function mapHtmlImages<T extends HtmlNode>(
  node: T,
  transform: (image: HtmlElement) => HtmlElement
): T | HtmlElement {
  if (node.type !== 'element') return node
  if (node.tagName === 'img') return transform(node)
  return {
    ...node,
    children: node.children.map((child) => mapHtmlImages(child, transform)),
  }
}

function rewriteImage(
  image: HtmlElement,
  manifest: MediaImageManifest,
  basePath: string
): HtmlElement {
  const { src } = image.properties
  const uploadPath = typeof src === 'string' ? pressUploadPath(src) : null
  if (!uploadPath) return image

  const entry = manifestEntry(uploadPath, manifest)
  if (!entry) return image

  return {
    ...image,
    properties: {
      ...image.properties,
      src: variantUrl(entry.variants[0]!, basePath),
      srcSet: variantSrcSet(entry, basePath),
      sizes: MEDIA_BODY_IMAGE_SIZES,
      width: entry.width,
      height: entry.height,
      loading: 'lazy',
      decoding: 'async',
    },
  }
}

export function optimizeHtmlImages(
  html: string,
  manifest: MediaImageManifest,
  basePath = ''
): string {
  const tree = imageHtml.parse(html)
  let changed = false
  const children = tree.children.map((node) =>
    mapHtmlImages(node, (image) => {
      const rewritten = rewriteImage(image, manifest, basePath)
      if (rewritten !== image) changed = true
      return rewritten
    })
  )
  return changed ? imageHtml.stringify({ ...tree, children }) : html
}

function htmlImageSources(html: string | undefined): string[] {
  if (!html) return []
  const sources: string[] = []
  imageHtml.parse(html).children.forEach((node) => {
    mapHtmlImages(node, (image) => {
      const { src } = image.properties
      if (typeof src === 'string' && src) sources.push(src)
      return image
    })
  })
  return sources
}

function contentImageSources(block: BlogContentBlock): string[] {
  return block.type === 'image' ? [block.url] : htmlImageSources(block.html)
}

function dynamicImageSources(block: BlogDynamicBlock): string[] {
  // Interactive embeds are self-contained documents; leave them alone.
  return block.type === 'rich-text' ? htmlImageSources(block.body) : []
}

/**
 * Every CMS image a detail page shows in its layout. The share image is left
 * out: crawlers fetch it from the CMS directly.
 */
export function collectMediaImageUrls(post: MediaPost): string[] {
  const sources = [
    ...(post.coverImage ? [post.coverImage.url] : []),
    ...(post.content ?? []).flatMap(contentImageSources),
    ...htmlImageSources(post.bodyHtml),
    ...(post.blocks ?? []).flatMap(dynamicImageSources),
  ]
  const urls = sources.flatMap((src) => {
    const url = pressUploadPath(src)
    return url ? [url] : []
  })
  return [...new Set(urls)]
}

function optimizeContentBlock(
  block: BlogContentBlock,
  manifest: MediaImageManifest,
  basePath: string
): BlogContentBlock {
  if (block.type === 'image') {
    return optimizeMediaImage(block, manifest, basePath) ?? block
  }
  return { ...block, html: optimizeHtmlImages(block.html, manifest, basePath) }
}

function optimizeDynamicBlock(
  block: BlogDynamicBlock,
  manifest: MediaImageManifest,
  basePath: string
): BlogDynamicBlock {
  if (block.type !== 'rich-text') return block
  return { ...block, body: optimizeHtmlImages(block.body, manifest, basePath) }
}

/** Returns a copy of the post whose layout images point at local variants. */
export function withOptimizedMediaImages<T extends MediaPost>(
  post: T,
  manifest: MediaImageManifest,
  basePath = ''
): T {
  const optimized = {
    ...post,
    coverImage: optimizeMediaImage(post.coverImage, manifest, basePath),
    bodyHtml:
      post.bodyHtml === undefined
        ? undefined
        : optimizeHtmlImages(post.bodyHtml, manifest, basePath),
    content: post.content?.map((block) =>
      optimizeContentBlock(block, manifest, basePath)
    ),
    blocks: post.blocks?.map((block) =>
      optimizeDynamicBlock(block, manifest, basePath)
    ),
  }

  if (post.type !== 'podcast') return optimized as T

  return {
    ...optimized,
    relatedEpisodes: post.relatedEpisodes.map((episode) => ({
      ...episode,
      coverImage: optimizeMediaImage(episode.coverImage, manifest, basePath),
    })),
  } as T
}
