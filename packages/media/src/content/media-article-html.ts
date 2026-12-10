import { mediaFragmentHref } from './media-anchors'
import { youtubeEmbedUrl } from './media-embed'
import { decodeHtml, stripBlogHtml } from './media-text'
import type { BlogFootnote, BlogTocItem } from './types'

function slugifyText(value: string): string {
  const slug = value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || 'section'
}

function uniqueSlug(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base)
    return base
  }

  let index = 2
  while (used.has(`${base}-${index}`)) {
    index += 1
  }
  const slug = `${base}-${index}`
  used.add(slug)
  return slug
}

export function normaliseSummaryHtml(value: string): string | undefined {
  const html = value.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, '').trim()

  return html || undefined
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function replaceYoutubeOembeds(html: string): string {
  return html.replace(
    /<figure\b[^>]*>\s*<oembed\b[^>]*\burl=["']([^"']+)["'][^>]*>\s*<\/oembed>\s*<\/figure>/gi,
    (match, encodedSrc: string) => {
      const src = decodeHtml(encodedSrc)
      const embedUrl = youtubeEmbedUrl(src)
      if (!embedUrl) return match

      return `<div class="media-detail-video-frame"><div class="media-detail-video-aspect"><iframe title="${escapeHtmlAttribute(src)}" src="${escapeHtmlAttribute(embedUrl)}" class="media-detail-video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div></div><figure class="media"></figure>`
    }
  )
}

export function normaliseMediaArticleHtml(rawHtml: string): {
  html: string
  toc: BlogTocItem[]
  footnotes: BlogFootnote[]
} {
  const usedIds = new Set<string>()
  const footnotes: BlogFootnote[] = []
  const withoutFootnoteContainer = replaceYoutubeOembeds(rawHtml).replace(
    /<section\b[^>]*class=["'][^"']*\bfootnotes-container\b[^"']*["'][\s\S]*?<\/section>/gi,
    ''
  )

  const withFootnoteRefs = withoutFootnoteContainer.replace(
    /<sup\b([^>]*)class=["'][^"']*\bfootnote\b[^"']*["']([^>]*)>[\s\S]*?<\/sup>/gi,
    (match, beforeAttrs, afterAttrs) => {
      const attrs = `${beforeAttrs} ${afterAttrs}`
      const id = /data-id=["']([^"']+)["']/.exec(attrs)?.[1]
      const rawIndex = /data-index=["']([^"']+)["']/.exec(attrs)?.[1]
      const encodedContent = /data-content=["']([^"']*)["']/.exec(attrs)?.[1]
      if (!id || !rawIndex || !encodedContent) return match

      const index = Number.parseInt(rawIndex, 10)
      if (!Number.isFinite(index)) return match

      const valueHTML = decodeHtml(encodedContent)
      const refId = `fntref-${id}`
      const footnoteId = `fnt-${id}`
      footnotes.push({
        id,
        index,
        refId,
        refValue: `[${index}]`,
        valueHTML,
        valueText: stripBlogHtml(valueHTML),
      })

      return `<a class="footnote" href="#${footnoteId}"><sup><span class="anchor" id="${refId}"></span><span>[${index}]</span></sup></a>`
    }
  )

  const toc: BlogTocItem[] = []
  let blockIndex = 0
  const html = withFootnoteRefs.replace(
    /<h([1-6])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (match, level, rawAttrs, innerHtml) => {
      const title = stripBlogHtml(innerHtml)
      if (!title) return match

      const idMatch = /\sid=["']([^"']+)["']/.exec(rawAttrs)
      const id = idMatch?.[1] ?? uniqueSlug(slugifyText(title), usedIds)
      if (idMatch) usedIds.add(id)
      const tag = `h${level}`
      toc.push({
        level: Number.parseInt(level, 10),
        tag,
        href: mediaFragmentHref(id),
        title,
        blockIndex,
      })
      blockIndex += 1

      const attrs = idMatch ? rawAttrs : `${rawAttrs} id="${id}"`
      return `<${tag}${attrs}>${innerHtml}</${tag}>`
    }
  )

  return { html, toc, footnotes }
}

export function estimateReadingTime(value: string): number {
  const text = decodeHtml(
    value
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
  const words = text.split(/\s+/).filter(Boolean).length
  if (words === 0) return 0
  return Math.max(1, Math.ceil(words / 200))
}
